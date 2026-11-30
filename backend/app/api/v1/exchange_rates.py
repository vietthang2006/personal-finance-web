from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated
from uuid import uuid4

import httpx
from defusedxml import DefusedXmlException
from defusedxml.ElementTree import ParseError
from fastapi import APIRouter, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import CurrentUser, DbSession
from app.core.rate_limit import enforce_rate_limit, extract_client_ip
from app.models.currency import ExchangeRate
from app.schemas.exchange_rate import ExchangeRateRead, ExchangeRateSyncResult, RateType
from app.services.exchange_rate_service import VCB_SOURCE, sync_vcb_exchange_rates


router = APIRouter(prefix="/exchange-rates", tags=["exchange rates"])
RATE_PRECISION = Decimal("0.00000001")


def _find_latest_rate(
    db: Session,
    base: str,
    target: str,
    source: str,
    rate_type: RateType,
) -> ExchangeRate | None:
    return db.scalar(
        select(ExchangeRate)
        .where(
            ExchangeRate.base_currency == base,
            ExchangeRate.target_currency == target,
            ExchangeRate.source == source,
            ExchangeRate.rate_type == rate_type,
        )
        .order_by(ExchangeRate.fetched_at.desc())
        .limit(1)
    )


@router.get("/latest", response_model=ExchangeRateRead)
def get_latest_exchange_rate(
    user: CurrentUser,
    db: DbSession,
    base_currency: Annotated[str, Query(min_length=3, max_length=3, pattern=r"^[A-Za-z]{3}$")],
    target_currency: Annotated[str, Query(min_length=3, max_length=3, pattern=r"^[A-Za-z]{3}$")],
    source: Annotated[str, Query(min_length=1, max_length=30)] = VCB_SOURCE,
    rate_type: RateType = "transfer_buy",
) -> ExchangeRate | ExchangeRateRead:
    base = base_currency.upper()
    target = target_currency.upper()
    src = source.upper()

    if base == target:
        now = datetime.now(timezone.utc)
        return ExchangeRateRead(
            id=uuid4(),
            base_currency=base,
            target_currency=target,
            rate_date=now.date(),
            rate=Decimal("1.00000000"),
            source=src,
            rate_type=rate_type,
            fetched_at=now,
        )

    # 1. Direct rate (e.g. USD -> VND)
    direct = _find_latest_rate(db, base, target, src, rate_type)
    if direct is not None:
        return direct

    # 2. Inverse rate (e.g. VND -> USD computed from USD -> VND)
    inverse = _find_latest_rate(db, target, base, src, rate_type)
    if inverse is not None and inverse.rate > 0:
        return ExchangeRateRead(
            id=inverse.id,
            base_currency=base,
            target_currency=target,
            rate_date=inverse.rate_date,
            rate=(Decimal("1") / Decimal(str(inverse.rate))).quantize(RATE_PRECISION),
            source=inverse.source,
            rate_type=inverse.rate_type,
            fetched_at=inverse.fetched_at,
        )

    # 3. Cross-rate via VND (e.g. USD -> EUR computed from USD -> VND and EUR -> VND)
    if base != "VND" and target != "VND":
        base_to_vnd = _find_latest_rate(db, base, "VND", src, rate_type)
        target_to_vnd = _find_latest_rate(db, target, "VND", src, rate_type)
        if (
            base_to_vnd is not None
            and target_to_vnd is not None
            and target_to_vnd.rate > 0
        ):
            cross_rate = (
                Decimal(str(base_to_vnd.rate)) / Decimal(str(target_to_vnd.rate))
            ).quantize(RATE_PRECISION)
            return ExchangeRateRead(
                id=base_to_vnd.id,
                base_currency=base,
                target_currency=target,
                rate_date=min(base_to_vnd.rate_date, target_to_vnd.rate_date),
                rate=cross_rate,
                source=src,
                rate_type=rate_type,
                fetched_at=min(base_to_vnd.fetched_at, target_to_vnd.fetched_at),
            )

    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exchange rate not found")


@router.post("/sync", response_model=ExchangeRateSyncResult)
def sync_exchange_rates(user: CurrentUser, request: Request) -> ExchangeRateSyncResult:
    ip = extract_client_ip(request) or "unknown"
    enforce_rate_limit(f"exchange_sync:user:{user.id}", max_requests=3, window_seconds=300)
    enforce_rate_limit(f"exchange_sync:ip:{ip}", max_requests=10, window_seconds=300)
    try:
        inserted = sync_vcb_exchange_rates()
    except (httpx.HTTPError, ParseError, DefusedXmlException, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not retrieve valid exchange rates from VCB",
        ) from exc

    message = (
        "Exchange rates updated"
        if inserted
        else "No new rate snapshots; rates may be unchanged or recently synchronized"
    )
    return ExchangeRateSyncResult(source=VCB_SOURCE, inserted=inserted, message=message)