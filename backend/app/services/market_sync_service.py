from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import logging
import re
from typing import Any

from defusedxml import DefusedXmlException, ElementTree
import httpx
from sqlalchemy import func, select, text
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.investment import MarketCatalog, MarketPriceHistory

logger = logging.getLogger(__name__)

MAX_MARKET_PAYLOAD_BYTES = 2 * 1024 * 1024  # 2MB safety cap
_UNSAFE_XML_DECL_RE = re.compile(rb"<!\s*(DOCTYPE|ENTITY)\b", re.IGNORECASE)
MONEY_Q = Decimal("0.01")


def _qm(val: Decimal) -> Decimal:
    return val.quantize(MONEY_Q, rounding=ROUND_HALF_UP)


def _normalize_gold_per_chi(raw_val: Decimal) -> Decimal:
    """
    Normalizes SJC gold quotes to VND per chi (1 luong = 10 chi).
    - e.g. 84.50 (million VND / luong) -> 8,450,000 VND / chi
    - e.g. 84500 (thousand VND / luong) -> 8,450,000 VND / chi
    - e.g. 84500000 (VND / luong) -> 8,450,000 VND / chi
    - e.g. 8450000 (VND / chi) -> 8,450,000 VND / chi
    """
    if raw_val <= 0:
        raise ValueError("Gold price must be positive")
    if raw_val < Decimal("1000"):
        return _qm(raw_val * Decimal("100000"))
    if raw_val < Decimal("1000000"):
        return _qm(raw_val * Decimal("100"))
    if raw_val >= Decimal("20000000"):
        return _qm(raw_val / Decimal("10"))
    return _qm(raw_val)


def _parse_decimal(raw: str | None) -> Decimal | None:
    if not raw:
        return None
    cleaned = raw.replace(",", "").replace(" ", "").strip()
    if not cleaned:
        return None
    try:
        val = Decimal(cleaned)
    except InvalidOperation:
        return None
    return val if val > 0 else None


def parse_sjc_gold_xml(content: bytes) -> dict[str, tuple[Decimal, Decimal]]:
    """Parses SJC public gold XML safely into {'SJC': (buy, sell), 'NHAN_9999': (buy, sell)} in VND/chi."""
    if len(content) > MAX_MARKET_PAYLOAD_BYTES:
        raise ValueError("Gold XML payload exceeds maximum allowed size")
    if _UNSAFE_XML_DECL_RE.search(content):
        raise ValueError("Unsafe XML declaration (DOCTYPE/ENTITY) is not permitted")

    root = ElementTree.fromstring(content)
    quotes: dict[str, tuple[Decimal, Decimal]] = {}

    for item in root.findall(".//item"):
        item_type = (item.get("type") or "").lower()
        buy = _parse_decimal(item.get("buy"))
        sell = _parse_decimal(item.get("sell"))
        if buy is None or sell is None:
            continue

        buy_chi = _normalize_gold_per_chi(buy)
        sell_chi = _normalize_gold_per_chi(sell)

        if "sjc" in item_type and ("1l" in item_type or "10l" in item_type or "miếng" in item_type or "mieng" in item_type):
            quotes.setdefault("SJC", (buy_chi, sell_chi))
        elif ("nhẫn" in item_type or "nhan" in item_type) and "99,99" in item_type or "9999" in item_type:
            quotes.setdefault("NHAN_9999", (buy_chi, sell_chi))

    return quotes


def parse_vndirect_eod_json(payload: dict[str, Any]) -> tuple[date, Decimal] | None:
    """
    Parses standard VNDirect dchart UDF response:
      {"s": "ok", "t": [1734480000, ...], "c": [132.5, ...]}
    Returns latest (price_date, price_vnd). Values < 1000 are scaled by 1,000 (thousand VND -> VND).
    """
    if not isinstance(payload, dict) or payload.get("s") != "ok":
        return None
    times = payload.get("t") or []
    closes = payload.get("c") or []
    if not times or not closes:
        return None
    try:
        latest_ts = int(times[-1])
        latest_close = Decimal(str(closes[-1]))
    except (ValueError, TypeError, InvalidOperation):
        return None
    if latest_close <= 0:
        return None
    price_vnd = _qm(latest_close * Decimal("1000")) if latest_close < Decimal("1000") else _qm(latest_close)
    price_dt = datetime.fromtimestamp(latest_ts, tz=timezone.utc).date()
    return price_dt, price_vnd


def _fetch_sjc_gold(client: httpx.Client) -> dict[str, tuple[Decimal, Decimal]]:
    resp = client.get(settings.market_gold_api_url)
    resp.raise_for_status()
    return parse_sjc_gold_xml(resp.content)


def _fetch_stock_eod(client: httpx.Client, symbol: str, today: date) -> tuple[date, Decimal] | None:
    to_ts = int(datetime(today.year, today.month, today.day, 23, 59, 59, tzinfo=timezone.utc).timestamp())
    from_ts = to_ts - 14 * 86400  # 14-day window to cover weekends/holidays
    resp = client.get(
        settings.market_stock_api_url,
        params={
            "resolution": "D",
            "symbol": symbol.upper(),
            "from": from_ts,
            "to": to_ts,
        },
    )
    resp.raise_for_status()
    return parse_vndirect_eod_json(resp.json())


def sync_vn_market_prices(*, force: bool = False) -> dict[str, Any]:
    """
    Resilient 3-tier Vietnam market price sync:
    - Protected by PostgreSQL advisory lock & cooldown interval.
    - Gold & Stock/ETF sources run independently; failures fall back to existing DB snapshots.
    """
    now = datetime.now(timezone.utc)
    today = now.date()
    updated_symbols: list[str] = []
    errors: list[str] = []

    with SessionLocal() as db:
        db.execute(text("SELECT pg_advisory_xact_lock(20261219, 1)"))

        if not force and settings.market_sync_cooldown_minutes > 0:
            last_live_sync = db.scalar(
                select(func.max(MarketCatalog.updated_at)).where(
                    MarketCatalog.source != "seed_baseline"
                )
            )
            if last_live_sync is not None and now - last_live_sync < timedelta(
                minutes=settings.market_sync_cooldown_minutes
            ):
                db.rollback()
                return {
                    "updated_symbols": [],
                    "updated_count": 0,
                    "skipped_cooldown": True,
                    "errors": [],
                    "synced_at": now,
                    "message": "Market prices were recently synchronized; using cached DB values.",
                }

        catalog_rows = list(db.scalars(select(MarketCatalog)).all())
        by_symbol = {row.symbol.upper(): row for row in catalog_rows}

        timeout = httpx.Timeout(settings.market_sync_timeout_seconds)
        headers = {"User-Agent": "PersonalFinanceWeb/1.0"}

        with httpx.Client(timeout=timeout, headers=headers, follow_redirects=True) as client:
            # 1. Gold sync (SJC XML)
            try:
                gold_quotes = _fetch_sjc_gold(client)
                for sym, (buy_p, sell_p) in gold_quotes.items():
                    row = by_symbol.get(sym)
                    if row is None:
                        continue
                    row.buy_price = buy_p
                    row.sell_price = sell_p
                    row.source = "sjc_xml"
                    row.updated_at = now
                    db.execute(
                        pg_insert(MarketPriceHistory)
                        .values(catalog_id=row.id, price_date=today, price=buy_p)
                        .on_conflict_do_update(
                            index_elements=["catalog_id", "price_date"],
                            set_={"price": buy_p},
                        )
                    )
                    updated_symbols.append(sym)
            except (httpx.HTTPError, ElementTree.ParseError, DefusedXmlException, ValueError) as exc:
                logger.warning("Gold market sync failed; keeping cached DB prices: %s", exc)
                errors.append(f"gold: {exc}")

            # 2. Stocks & ETFs sync (VNDirect public EOD JSON)
            equity_rows = [r for r in catalog_rows if r.asset_class in ("stock", "fund")]
            for row in equity_rows:
                try:
                    parsed = _fetch_stock_eod(client, row.symbol, today)
                    if parsed is None:
                        continue
                    p_date, price_vnd = parsed
                    row.buy_price = price_vnd
                    row.sell_price = price_vnd
                    row.source = "vndirect_eod"
                    row.updated_at = now
                    db.execute(
                        pg_insert(MarketPriceHistory)
                        .values(catalog_id=row.id, price_date=p_date, price=price_vnd)
                        .on_conflict_do_update(
                            index_elements=["catalog_id", "price_date"],
                            set_={"price": price_vnd},
                        )
                    )
                    updated_symbols.append(row.symbol)
                except (httpx.HTTPError, ValueError) as exc:
                    logger.warning("Stock sync failed for %s: %s", row.symbol, exc)
                    errors.append(f"{row.symbol}: {exc}")

        db.commit()

    return {
        "updated_symbols": updated_symbols,
        "updated_count": len(updated_symbols),
        "skipped_cooldown": False,
        "errors": errors,
        "synced_at": now,
        "message": (
            f"Synchronized {len(updated_symbols)} Vietnamese market symbols."
            if updated_symbols
            else "No external prices updated; retained cached DB snapshots."
        ),
    }


def _scheduled_market_sync_job() -> None:
    try:
        result = sync_vn_market_prices(force=False)
        logger.info(
            "Scheduled market sync finished: updated=%s skipped=%s errors=%s",
            result["updated_count"],
            result["skipped_cooldown"],
            len(result["errors"]),
        )
    except Exception:
        logger.exception("Scheduled market sync failed unexpectedly")


def create_market_sync_scheduler():
    """Creates an APScheduler BackgroundScheduler running Mon-Fri at 09:30 & 15:30 VN time."""
    from apscheduler.schedulers.background import BackgroundScheduler
    from apscheduler.triggers.cron import CronTrigger

    scheduler = BackgroundScheduler(timezone=settings.market_sync_timezone)
    trigger = CronTrigger(
        day_of_week="mon-fri",
        hour=settings.market_sync_cron_hours,
        minute=settings.market_sync_cron_minute,
        timezone=settings.market_sync_timezone,
    )
    scheduler.add_job(
        _scheduled_market_sync_job,
        trigger=trigger,
        id="vn_market_price_sync",
        replace_existing=True,
        max_instances=1,
        coalesce=True,
        misfire_grace_time=300,
    )
    return scheduler

