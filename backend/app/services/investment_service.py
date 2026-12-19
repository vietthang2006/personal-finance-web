from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID, uuid4

from dateutil.relativedelta import relativedelta
from sqlalchemy.orm import Session

from app.core.datetime_utils import get_user_today
from app.core.errors import AppError
from app.models.investment import InvestmentHolding, InvestmentTrade, MarketCatalog
from app.models.transaction import Transaction
from app.models.user import User
from app.repositories import (
    AccountRepository,
    AuditLogRepository,
    CategoryRepository,
    InvestmentRepository,
    TransactionRepository,
)
from app.schemas.investment import (
    AllocationItem,
    HoldingCreate,
    HoldingDetailRead,
    HoldingHistoryPoint,
    HoldingHistoryResponse,
    HoldingRead,
    HoldingUpdate,
    InvestmentTradeRead,
    MarketCatalogAdminUpdate,
    MarketCatalogRead,
    MarketHistoryResponse,
    MarketPricePoint,
    PortfolioHistoryPoint,
    PortfolioHistoryResponse,
    PortfolioSummaryResponse,
    TradeCreate,
    TradeResponse,
)

MONEY_Q = Decimal("0.01")
QTY_Q = Decimal("0.0001")


def _qm(val: Decimal) -> Decimal:
    return val.quantize(MONEY_Q, rounding=ROUND_HALF_UP)


def _qq(val: Decimal) -> Decimal:
    return val.quantize(QTY_Q, rounding=ROUND_HALF_UP)


def compute_term_deposit_accrued_interest(
    principal: Decimal,
    annual_rate_pct: Decimal | None,
    start_date: date | None,
    maturity_date: date | None,
    as_of: date,
) -> Decimal:
    if not annual_rate_pct or annual_rate_pct <= 0 or start_date is None:
        return Decimal("0.00")
    end_ref = min(as_of, maturity_date) if maturity_date is not None else as_of
    days_elapsed = max(0, (end_ref - start_date).days)
    interest = principal * (annual_rate_pct / Decimal("100")) * (Decimal(days_elapsed) / Decimal("365"))
    return _qm(interest)


def compute_wac_after_buy(
    old_qty: Decimal,
    old_avg_cost: Decimal,
    buy_qty: Decimal,
    buy_price: Decimal,
    fee: Decimal = Decimal("0"),
) -> tuple[Decimal, Decimal]:
    """Weighted average cost (WAC) including transaction fee."""
    new_qty = _qq(old_qty + buy_qty)
    if new_qty <= 0:
        return Decimal("0.0000"), Decimal("0.00")
    total_cost = (old_qty * old_avg_cost) + (buy_qty * buy_price) + fee
    return new_qty, _qm(total_cost / new_qty)


class InvestmentService:
    def __init__(
        self,
        db: Session,
        investment_repo: InvestmentRepository,
        account_repo: AccountRepository,
        category_repo: CategoryRepository,
        transaction_repo: TransactionRepository,
        audit_repo: AuditLogRepository | None = None,
    ) -> None:
        self.db = db
        self.investment_repo = investment_repo
        self.account_repo = account_repo
        self.category_repo = category_repo
        self.transaction_repo = transaction_repo
        self.audit_repo = audit_repo

    # ------------------------------------------------------------------
    # Market Catalog
    # ------------------------------------------------------------------
    def list_market_catalog(self, asset_class: str | None = None) -> list[MarketCatalogRead]:
        rows = self.investment_repo.list_market_catalog(asset_class=asset_class)
        return [MarketCatalogRead.model_validate(r) for r in rows]

    def get_market_history(
        self, symbol: str, months: int = 24, days: int | None = None
    ) -> MarketHistoryResponse:
        cat = self.investment_repo.get_catalog_by_symbol(symbol)
        if cat is None:
            raise AppError(
                code="MARKET_SYMBOL_NOT_FOUND",
                status_code=404,
                message=f"Market symbol '{symbol}' not found in catalog",
            )
        today = date.today()
        if days is not None:
            since_dt = today - timedelta(days=days)
            rows = self.investment_repo.get_price_history(cat.id, since_date=since_dt)
            granularity = "daily"
        else:
            since_dt = today - relativedelta(months=months)
            rows = self.investment_repo.get_price_history(cat.id, since_date=since_dt)
            if not rows:
                rows = self.investment_repo.get_price_history(cat.id, limit_months=months)
            granularity = "daily" if len(rows) > months + 5 else "monthly"

        points = [MarketPricePoint(price_date=r.price_date, price=r.price) for r in rows]

        # For bank savings rates without price rows, generate a clean reference growth curve
        # (100,000,000 VND compounded at annual_rate) so every catalog row has a chart.
        if not points and cat.asset_class == "bank_rate":
            annual = float(cat.annual_rate or Decimal("5.0")) / 100.0
            base_val = 100_000_000.0
            if days is not None:
                step = max(1, days // 30)
                cur = today - timedelta(days=days)
                while cur < today:
                    elapsed = (cur - (today - timedelta(days=days))).days
                    val = base_val * ((1.0 + annual) ** (elapsed / 365.0))
                    points.append(MarketPricePoint(price_date=cur, price=_qm(Decimal(str(val)))))
                    cur += timedelta(days=step)
                val_end = base_val * ((1.0 + annual) ** (days / 365.0))
                points.append(MarketPricePoint(price_date=today, price=_qm(Decimal(str(val_end)))))
                granularity = "daily"
            else:
                n_pts = max(6, min(months, 24))
                base_month = today.replace(day=1)
                monthly_factor = (1.0 + annual) ** (1.0 / 12.0)
                for idx in range(n_pts):
                    dt = base_month - relativedelta(months=(n_pts - 1 - idx))
                    val = base_val * (monthly_factor ** idx)
                    points.append(MarketPricePoint(price_date=dt, price=_qm(Decimal(str(val)))))
                granularity = "monthly"

        return MarketHistoryResponse(
            symbol=cat.symbol,
            name=cat.name,
            asset_class=cat.asset_class,  # type: ignore[arg-type]
            unit="VND (mốc 100tr)" if cat.asset_class == "bank_rate" else cat.unit,
            granularity=granularity,  # type: ignore[arg-type]
            points=points,
        )

    def _build_holding_series(
        self,
        holding: InvestmentHolding,
        today: date,
        months: int,
        days: int | None = None,
        since_purchase: bool = False,
        catalog_map: dict[UUID, MarketCatalog] | None = None,
    ) -> list[HoldingHistoryPoint]:
        cost_basis = _qm(holding.quantity * holding.avg_cost)
        purchase_dt = holding.start_date or holding.created_at.date()
        points: list[HoldingHistoryPoint] = []

        if days is not None:
            window_start = today - timedelta(days=days)
        else:
            window_start = today - relativedelta(months=max(1, months - 1))
        if since_purchase and purchase_dt > window_start:
            window_start = purchase_dt

        if holding.asset_type == "term_deposit":
            start_dt = purchase_dt
            eff_start = max(start_dt, window_start)
            cursor = eff_start
            seen_dates: set[date] = set()
            step_delta = timedelta(days=max(1, days // 30)) if days is not None else None
            while cursor < today:
                accrued = compute_term_deposit_accrued_interest(
                    cost_basis, holding.interest_rate, start_dt, holding.maturity_date, cursor
                )
                val = _qm(cost_basis + accrued)
                points.append(
                    HoldingHistoryPoint(
                        as_of_date=cursor,
                        unit_price=val,
                        total_value=val,
                        cost_basis=cost_basis,
                        pnl=accrued,
                    )
                )
                seen_dates.add(cursor)
                cursor = cursor + step_delta if step_delta is not None else cursor + relativedelta(months=1)
            if today not in seen_dates:
                accrued_now = compute_term_deposit_accrued_interest(
                    cost_basis, holding.interest_rate, start_dt, holding.maturity_date, today
                )
                val_now = _qm(cost_basis + accrued_now)
                points.append(
                    HoldingHistoryPoint(
                        as_of_date=today,
                        unit_price=val_now,
                        total_value=val_now,
                        cost_basis=cost_basis,
                        pnl=accrued_now,
                    )
                )
            return points

        catalog = None
        if holding.catalog_id is not None:
            catalog = (
                catalog_map.get(holding.catalog_id)
                if catalog_map is not None
                else self.investment_repo.get_catalog_by_id(holding.catalog_id)
            )

        if catalog is not None:
            hist_rows = self.investment_repo.get_price_history(
                catalog.id, since_date=window_start
            )
            if not hist_rows and days is None:
                hist_rows = self.investment_repo.get_price_history(catalog.id, limit_months=months)
            for row in hist_rows:
                if since_purchase and row.price_date < purchase_dt:
                    continue
                val = _qm(holding.quantity * row.price)
                points.append(
                    HoldingHistoryPoint(
                        as_of_date=row.price_date,
                        unit_price=_qm(row.price),
                        total_value=val,
                        cost_basis=cost_basis,
                        pnl=_qm(val - cost_basis),
                    )
                )
            # Anchor purchase date if requested and missing from series
            if since_purchase and (not points or points[0].as_of_date > purchase_dt):
                points.insert(
                    0,
                    HoldingHistoryPoint(
                        as_of_date=purchase_dt,
                        unit_price=_qm(holding.avg_cost),
                        total_value=cost_basis,
                        cost_basis=cost_basis,
                        pnl=Decimal("0.00"),
                    ),
                )
            cur_unit, _ = self._resolve_price(holding, catalog)
            cur_val = _qm(holding.quantity * cur_unit)
            if not points or points[-1].as_of_date < today:
                points.append(
                    HoldingHistoryPoint(
                        as_of_date=today,
                        unit_price=cur_unit,
                        total_value=cur_val,
                        cost_basis=cost_basis,
                        pnl=_qm(cur_val - cost_basis),
                    )
                )
            else:
                points[-1] = HoldingHistoryPoint(
                    as_of_date=today,
                    unit_price=cur_unit,
                    total_value=cur_val,
                    cost_basis=cost_basis,
                    pnl=_qm(cur_val - cost_basis),
                )
            return points

        # Custom unlinked holding: build series from recorded trades + current price
        trades = list(reversed(self.investment_repo.list_trades_by_holding(holding.id)))
        by_date: dict[date, Decimal] = {}
        for tr in trades:
            if tr.unit_price > 0 and tr.trade_date >= window_start:
                by_date[tr.trade_date] = _qm(tr.unit_price)
        cur_unit = _qm(holding.manual_price if holding.manual_price is not None else holding.avg_cost)
        by_date[today] = cur_unit
        if len(by_date) == 1:
            anchor = min(today - timedelta(days=1), purchase_dt)
            if anchor < today:
                by_date[anchor] = _qm(holding.avg_cost)

        for dt in sorted(by_date.keys()):
            up = by_date[dt]
            val = _qm(holding.quantity * up)
            points.append(
                HoldingHistoryPoint(
                    as_of_date=dt,
                    unit_price=up,
                    total_value=val,
                    cost_basis=cost_basis,
                    pnl=_qm(val - cost_basis),
                )
            )
        return points

    def get_holding_history(
        self,
        user: User,
        holding_id: UUID,
        months: int = 12,
        days: int | None = None,
        since_purchase: bool = False,
    ) -> HoldingHistoryResponse:
        today = get_user_today(getattr(user, "timezone", None))
        holding = self.investment_repo.get_holding_by_id(holding_id, user.id)
        if holding is None:
            raise AppError(code="HOLDING_NOT_FOUND", status_code=404, message="Investment holding not found")
        points = self._build_holding_series(
            holding, today, months=months, days=days, since_purchase=since_purchase
        )
        granularity = "daily" if (days is not None or len(points) > months + 5) else "monthly"
        return HoldingHistoryResponse(
            holding_id=holding.id,
            symbol=holding.symbol,
            name=holding.name,
            asset_type=holding.asset_type,  # type: ignore[arg-type]
            unit=holding.unit,
            currency_code=holding.currency_code,
            purchase_date=holding.start_date or holding.created_at.date(),
            granularity=granularity,  # type: ignore[arg-type]
            points=points,
        )

    def get_portfolio_history(
        self, user: User, months: int = 12, days: int | None = None
    ) -> PortfolioHistoryResponse:
        today = get_user_today(getattr(user, "timezone", None))
        base_currency = (getattr(user, "default_currency", None) or "VND").upper()
        holdings = self.investment_repo.list_holdings(user.id, status="active")
        granularity = "daily" if days is not None else "monthly"
        if not holdings:
            return PortfolioHistoryResponse(
                currency=base_currency, months=months, days=days, granularity=granularity, points=[]  # type: ignore[arg-type]
            )

        cat_map = {c.id: c for c in self.investment_repo.list_market_catalog()}
        if days is not None:
            step = 1 if days <= 60 else max(2, days // 45)
            date_grid: list[date] = []
            cur = today - timedelta(days=days)
            while cur < today:
                date_grid.append(cur)
                cur += timedelta(days=step)
            date_grid.append(today)
        else:
            date_grid = [
                (today.replace(day=1) - relativedelta(months=(months - 1 - i)))
                for i in range(months)
            ]
            if date_grid[-1] < today:
                date_grid[-1] = today

        per_holding_series = [
            self._build_holding_series(h, today, months=months, days=days, catalog_map=cat_map)
            for h in holdings
        ]

        points: list[PortfolioHistoryPoint] = []
        for target_dt in date_grid:
            total_val = Decimal("0.00")
            total_cost = Decimal("0.00")
            for h, series in zip(holdings, per_holding_series):
                if not series:
                    continue
                chosen = series[0]
                for pt in series:
                    if pt.as_of_date <= target_dt:
                        chosen = pt
                    else:
                        break
                total_val += chosen.total_value
                total_cost += chosen.cost_basis

            total_val = _qm(total_val)
            total_cost = _qm(total_cost)
            pnl = _qm(total_val - total_cost)
            pnl_pct = (
                float((pnl * Decimal("100") / total_cost).quantize(Decimal("0.01")))
                if total_cost > 0
                else 0.0
            )
            points.append(
                PortfolioHistoryPoint(
                    as_of_date=target_dt,
                    total_value=total_val,
                    total_cost_basis=total_cost,
                    unrealized_pnl=pnl,
                    unrealized_pnl_pct=pnl_pct,
                )
            )

        return PortfolioHistoryResponse(
            currency=base_currency,
            months=months,
            days=days,
            granularity=granularity,  # type: ignore[arg-type]
            points=points,
        )

    def update_market_catalog_item(
        self, symbol: str, data: MarketCatalogAdminUpdate
    ) -> MarketCatalogRead:
        cat = self.investment_repo.get_catalog_by_symbol(symbol)
        if cat is None:
            raise AppError(
                code="MARKET_SYMBOL_NOT_FOUND",
                status_code=404,
                message=f"Market symbol '{symbol}' not found in catalog",
            )
        payload = data.model_dump(exclude_unset=True)
        for field, value in payload.items():
            setattr(cat, field, value)
        cat.source = "admin_manual"
        cat.updated_at = datetime.now(timezone.utc)
        self.db.flush()
        self.db.commit()
        self.db.refresh(cat)
        return MarketCatalogRead.model_validate(cat)

    # ------------------------------------------------------------------
    # Valuation Helpers
    # ------------------------------------------------------------------
    def _resolve_price(
        self, holding: InvestmentHolding, catalog: MarketCatalog | None
    ) -> tuple[Decimal, str]:
        if holding.manual_price is not None:
            return _qm(holding.manual_price), "manual"
        if catalog is not None:
            # For gold, value owned holdings at shop buy_price (realizable liquidation value)
            if holding.asset_type == "gold" and catalog.buy_price is not None:
                return _qm(catalog.buy_price), f"market:{catalog.symbol}:buy_price"
            if catalog.buy_price is not None:
                return _qm(catalog.buy_price), f"market:{catalog.symbol}"
        return _qm(holding.avg_cost), "cost_basis"

    def _to_holding_read(
        self,
        holding: InvestmentHolding,
        today: date,
        catalog_map: dict[UUID, MarketCatalog] | None = None,
    ) -> HoldingRead:
        catalog = None
        if holding.catalog_id is not None:
            if catalog_map is not None:
                catalog = catalog_map.get(holding.catalog_id)
            else:
                catalog = self.investment_repo.get_catalog_by_id(holding.catalog_id)

        realized_pnl = _qm(self.investment_repo.sum_realized_pnl_by_holding(holding.id))
        cost_basis = _qm(holding.quantity * holding.avg_cost)
        accrued_interest = Decimal("0.00")

        if holding.asset_type == "term_deposit":
            current_unit_price = _qm(holding.avg_cost)
            price_source = "accrued_interest"
            if holding.status == "active":
                accrued_interest = compute_term_deposit_accrued_interest(
                    principal=cost_basis,
                    annual_rate_pct=holding.interest_rate,
                    start_date=holding.start_date,
                    maturity_date=holding.maturity_date,
                    as_of=today,
                )
                current_value = _qm(cost_basis + accrued_interest)
                unrealized_pnl = accrued_interest
            else:
                current_value = Decimal("0.00")
                unrealized_pnl = Decimal("0.00")
        else:
            current_unit_price, price_source = self._resolve_price(holding, catalog)
            current_value = _qm(holding.quantity * current_unit_price)
            unrealized_pnl = _qm(current_value - cost_basis)

        pnl_pct = (
            float((unrealized_pnl * Decimal("100") / cost_basis).quantize(Decimal("0.01")))
            if cost_basis > 0
            else 0.0
        )

        return HoldingRead(
            id=holding.id,
            user_id=holding.user_id,
            catalog_id=holding.catalog_id,
            asset_type=holding.asset_type,  # type: ignore[arg-type]
            symbol=holding.symbol,
            name=holding.name,
            unit=holding.unit,
            currency_code=holding.currency_code,
            quantity=holding.quantity,
            avg_cost=holding.avg_cost,
            manual_price=holding.manual_price,
            current_unit_price=current_unit_price,
            price_source=price_source,
            cost_basis=cost_basis,
            current_value=current_value,
            accrued_interest=accrued_interest,
            unrealized_pnl=unrealized_pnl,
            unrealized_pnl_pct=pnl_pct,
            realized_pnl=realized_pnl,
            interest_rate=holding.interest_rate,
            term_months=holding.term_months,
            start_date=holding.start_date,
            maturity_date=holding.maturity_date,
            bank_name=holding.bank_name,
            status=holding.status,  # type: ignore[arg-type]
            note=holding.note,
            created_at=holding.created_at,
            updated_at=holding.updated_at,
        )

    def get_total_active_portfolio_value(self, user_id: UUID, as_of: date) -> Decimal:
        holdings = self.investment_repo.list_holdings(user_id, status="active")
        if not holdings:
            return Decimal("0.00")
        catalogs = self.investment_repo.list_market_catalog()
        cat_map = {c.id: c for c in catalogs}
        total = Decimal("0.00")
        for h in holdings:
            read = self._to_holding_read(h, as_of, cat_map)
            total += read.current_value
        return _qm(total)

    # ------------------------------------------------------------------
    # CRUD & Summary
    # ------------------------------------------------------------------
    def get_summary(self, user: User) -> PortfolioSummaryResponse:
        today = get_user_today(getattr(user, "timezone", None))
        base_currency = (getattr(user, "default_currency", None) or "VND").upper()
        holdings = self.investment_repo.list_holdings(user.id, status="active")
        catalogs = self.investment_repo.list_market_catalog()
        cat_map = {c.id: c for c in catalogs}

        reads = [self._to_holding_read(h, today, cat_map) for h in holdings]
        total_cost = _qm(sum((r.cost_basis for r in reads), Decimal("0.00")))
        total_value = _qm(sum((r.current_value for r in reads), Decimal("0.00")))
        total_unrealized = _qm(total_value - total_cost)
        unrealized_pct = (
            float((total_unrealized * Decimal("100") / total_cost).quantize(Decimal("0.01")))
            if total_cost > 0
            else 0.0
        )
        total_realized = _qm(self.investment_repo.sum_realized_pnl_by_user(user.id))

        by_type: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
        for r in reads:
            if r.current_value > 0:
                by_type[r.asset_type] += r.current_value

        allocation = [
            AllocationItem(
                asset_type=atype,  # type: ignore[arg-type]
                amount=_qm(amt),
                percent=(
                    float((amt * Decimal("100") / total_value).quantize(Decimal("0.1")))
                    if total_value > 0
                    else 0.0
                ),
            )
            for atype, amt in sorted(by_type.items(), key=lambda kv: kv[1], reverse=True)
        ]

        # Top movers sorted by absolute VND unrealized PnL (avoids Monarch's % noise on tiny holdings)
        top_movers = sorted(reads, key=lambda r: abs(r.unrealized_pnl), reverse=True)[:5]

        return PortfolioSummaryResponse(
            currency=base_currency,
            total_cost_basis=total_cost,
            total_current_value=total_value,
            total_unrealized_pnl=total_unrealized,
            total_unrealized_pnl_pct=unrealized_pct,
            total_realized_pnl=total_realized,
            active_holding_count=len(reads),
            allocation=allocation,
            top_movers=top_movers,
        )

    def list_holdings(
        self,
        user: User,
        *,
        asset_type: str | None = None,
        status: str | None = None,
    ) -> list[HoldingRead]:
        today = get_user_today(getattr(user, "timezone", None))
        holdings = self.investment_repo.list_holdings(user.id, asset_type=asset_type, status=status)
        cat_map = {c.id: c for c in self.investment_repo.list_market_catalog()}
        return [self._to_holding_read(h, today, cat_map) for h in holdings]

    def get_holding_detail(self, user: User, holding_id: UUID) -> HoldingDetailRead:
        today = get_user_today(getattr(user, "timezone", None))
        holding = self.investment_repo.get_holding_by_id(holding_id, user.id)
        if holding is None:
            raise AppError(code="HOLDING_NOT_FOUND", status_code=404, message="Investment holding not found")
        base = self._to_holding_read(holding, today)
        trades = [InvestmentTradeRead.model_validate(t) for t in self.investment_repo.list_trades_by_holding(holding.id)]
        return HoldingDetailRead(**base.model_dump(), trades=trades)

    def create_holding(self, user: User, data: HoldingCreate) -> HoldingRead:
        today = get_user_today(getattr(user, "timezone", None))
        now = datetime.now(timezone.utc)
        t_date = data.trade_date or data.start_date or today

        catalog: MarketCatalog | None = None
        if data.catalog_symbol:
            catalog = self.investment_repo.get_catalog_by_symbol(data.catalog_symbol)
            if catalog is None:
                raise AppError(
                    code="MARKET_SYMBOL_NOT_FOUND",
                    status_code=404,
                    message=f"Market symbol '{data.catalog_symbol}' not found",
                )

        name = (data.name or (catalog.name if catalog else "")).strip()
        symbol = (data.symbol or (catalog.symbol if catalog else None))
        unit = data.unit or (catalog.unit if catalog else ("sổ" if data.asset_type == "term_deposit" else "đơn vị"))
        interest_rate = data.interest_rate
        term_months = data.term_months
        if catalog is not None and catalog.asset_class == "bank_rate":
            if interest_rate is None:
                interest_rate = catalog.annual_rate
            if term_months is None:
                term_months = catalog.term_months

        # Persist purchase / start date for ALL asset types so users can track performance since purchase
        start_date = data.trade_date or data.start_date or today
        maturity_date = data.maturity_date
        if data.asset_type == "term_deposit" and maturity_date is None and start_date and term_months:
            maturity_date = start_date + relativedelta(months=term_months)

        total_outlay = _qm(data.quantity * data.unit_cost + data.fee)
        _, avg_cost = compute_wac_after_buy(
            Decimal("0"), Decimal("0"), data.quantity, data.unit_cost, data.fee
        )

        capital_tx_id: UUID | None = None
        settlement_acc_id: UUID | None = None
        currency_code = data.currency_code

        try:
            if data.deduct_from_account and data.account_id is not None:
                account = self.account_repo.get_for_update(data.account_id, user.id)
                if account is None:
                    raise AppError(code="ACCOUNT_NOT_FOUND", status_code=404, message="Account not found")
                if getattr(account, "is_archived", False):
                    raise AppError(code="ACCOUNT_ARCHIVED", status_code=422, message="Cannot debit an archived account")
                if account.currency_code != currency_code:
                    raise AppError(code="CURRENCY_MISMATCH", status_code=422, message="Account currency does not match asset currency")
                new_bal = self.account_repo.update_balance_atomic(account.id, user.id, -total_outlay)
                if new_bal is None:
                    raise AppError(code="INSUFFICIENT_FUNDS", status_code=422, message="Account has insufficient funds")
                tx = Transaction(
                    id=uuid4(),
                    user_id=user.id,
                    account_id=account.id,
                    kind="expense",
                    category_id=None,
                    amount=total_outlay,
                    transaction_date=t_date,
                    description=f"Đầu tư / tích lũy: {name}",
                    source="investment_capital",
                    created_at=now,
                    updated_at=now,
                )
                self.transaction_repo.create_transaction(tx)
                capital_tx_id = tx.id
                settlement_acc_id = account.id

            holding = InvestmentHolding(
                id=uuid4(),
                user_id=user.id,
                catalog_id=catalog.id if catalog is not None else None,
                asset_type=data.asset_type,
                symbol=symbol,
                name=name,
                unit=unit,
                currency_code=currency_code,
                quantity=_qq(data.quantity),
                avg_cost=avg_cost,
                manual_price=data.manual_price,
                interest_rate=interest_rate,
                term_months=term_months,
                start_date=start_date,
                maturity_date=maturity_date,
                bank_name=data.bank_name,
                status="active",
                note=data.note,
                created_at=now,
                updated_at=now,
            )
            self.investment_repo.create_holding(holding)

            self.investment_repo.add_trade(
                InvestmentTrade(
                    id=uuid4(),
                    holding_id=holding.id,
                    user_id=user.id,
                    side="buy",
                    quantity=_qq(data.quantity),
                    unit_price=_qm(data.unit_cost),
                    fee=_qm(data.fee),
                    realized_pnl=Decimal("0.00"),
                    trade_date=t_date,
                    settlement_account_id=settlement_acc_id,
                    capital_tx_id=capital_tx_id,
                    note=data.note,
                    created_at=now,
                )
            )
            if self.audit_repo is not None:
                self.audit_repo.log(
                    action="CREATE_HOLDING",
                    entity_type="investment_holding",
                    actor_id=user.id,
                    entity_id=str(holding.id),
                    changes=data.model_dump(mode="json"),
                )
            self.db.commit()
        except AppError:
            self.db.rollback()
            raise

        self.db.refresh(holding)
        return self._to_holding_read(holding, today)

    def update_holding(self, user: User, holding_id: UUID, data: HoldingUpdate) -> HoldingRead:
        today = get_user_today(getattr(user, "timezone", None))
        holding = self.investment_repo.get_holding_by_id(holding_id, user.id)
        if holding is None:
            raise AppError(code="HOLDING_NOT_FOUND", status_code=404, message="Investment holding not found")
        payload = data.model_dump(exclude_unset=True)
        for field, value in payload.items():
            setattr(holding, field, value)
        holding.updated_at = datetime.now(timezone.utc)
        self.db.flush()
        self.db.commit()
        self.db.refresh(holding)
        return self._to_holding_read(holding, today)

    def delete_holding(self, user: User, holding_id: UUID) -> None:
        holding = self.investment_repo.get_holding_by_id(holding_id, user.id)
        if holding is None:
            raise AppError(code="HOLDING_NOT_FOUND", status_code=404, message="Investment holding not found")
        self.investment_repo.delete_holding(holding)
        self.db.commit()

    def record_trade(self, user: User, holding_id: UUID, data: TradeCreate) -> TradeResponse:
        today = get_user_today(getattr(user, "timezone", None))
        t_date = data.trade_date or today
        now = datetime.now(timezone.utc)
        new_balance: Decimal | None = None
        capital_tx_id: UUID | None = None
        yield_tx_id: UUID | None = None
        realized_pnl = Decimal("0.00")

        try:
            holding = self.investment_repo.get_holding_by_id(holding_id, user.id, for_update=True)
            if holding is None:
                raise AppError(code="HOLDING_NOT_FOUND", status_code=404, message="Investment holding not found")
            if holding.status != "active":
                raise AppError(code="HOLDING_CLOSED", status_code=409, message="Holding is already closed")

            account = None
            if data.settlement_account_id is not None:
                account = self.account_repo.get_for_update(data.settlement_account_id, user.id)
                if account is None:
                    raise AppError(code="ACCOUNT_NOT_FOUND", status_code=404, message="Settlement account not found")
                if account.currency_code != holding.currency_code:
                    raise AppError(code="CURRENCY_MISMATCH", status_code=422, message="Account currency does not match holding currency")

            if data.side == "buy":
                outlay = _qm(data.quantity * data.unit_price + data.fee)
                if account is not None:
                    new_balance = self.account_repo.update_balance_atomic(account.id, user.id, -outlay)
                    if new_balance is None:
                        raise AppError(code="INSUFFICIENT_FUNDS", status_code=422, message="Insufficient funds")
                    tx = Transaction(
                        id=uuid4(),
                        user_id=user.id,
                        account_id=account.id,
                        kind="expense",
                        category_id=None,
                        amount=outlay,
                        transaction_date=t_date,
                        description=f"Mua thêm {holding.name}",
                        source="investment_capital",
                        created_at=now,
                        updated_at=now,
                    )
                    self.transaction_repo.create_transaction(tx)
                    capital_tx_id = tx.id
                new_qty, new_avg = compute_wac_after_buy(
                    holding.quantity, holding.avg_cost, data.quantity, data.unit_price, data.fee
                )
                holding.quantity = new_qty
                holding.avg_cost = new_avg

            elif data.side == "sell":
                if data.quantity > holding.quantity:
                    raise AppError(code="INSUFFICIENT_HOLDING", status_code=422, message="Sell quantity exceeds owned quantity")
                proceeds = _qm(data.quantity * data.unit_price - data.fee)
                cost_removed = _qm(data.quantity * holding.avg_cost)
                realized_pnl = _qm(proceeds - cost_removed)
                if account is not None and proceeds > 0:
                    new_balance = self.account_repo.update_balance_atomic(account.id, user.id, proceeds)
                    tx = Transaction(
                        id=uuid4(),
                        user_id=user.id,
                        account_id=account.id,
                        kind="income",
                        category_id=None,
                        amount=proceeds,
                        transaction_date=t_date,
                        description=f"Bán tài sản {holding.name}",
                        source="investment_capital",
                        created_at=now,
                        updated_at=now,
                    )
                    self.transaction_repo.create_transaction(tx)
                    capital_tx_id = tx.id
                holding.quantity = _qq(holding.quantity - data.quantity)
                if holding.quantity == 0:
                    holding.status = "closed"

            elif data.side == "settle":
                # Term deposit settlement: principal back as investment_capital, interest as income
                principal = _qm(holding.quantity * holding.avg_cost)
                received = _qm(data.quantity * data.unit_price - data.fee)
                interest_earned = max(Decimal("0.00"), _qm(received - principal))
                realized_pnl = _qm(received - principal)
                if account is not None:
                    new_balance = self.account_repo.update_balance_atomic(account.id, user.id, received)
                    cap_tx = Transaction(
                        id=uuid4(),
                        user_id=user.id,
                        account_id=account.id,
                        kind="income",
                        category_id=None,
                        amount=min(principal, received),
                        transaction_date=t_date,
                        description=f"Tất toán gốc sổ tiết kiệm {holding.name}",
                        source="investment_capital",
                        created_at=now,
                        updated_at=now,
                    )
                    self.transaction_repo.create_transaction(cap_tx)
                    capital_tx_id = cap_tx.id
                    if interest_earned > 0:
                        inv_cat = self.category_repo.get_system_by_code("investment", kind="income")
                        y_tx = Transaction(
                            id=uuid4(),
                            user_id=user.id,
                            account_id=account.id,
                            kind="income",
                            category_id=inv_cat.id if inv_cat is not None else None,
                            amount=interest_earned,
                            transaction_date=t_date,
                            description=f"Lãi tất toán sổ tiết kiệm {holding.name}",
                            source="investment_yield",
                            created_at=now,
                            updated_at=now,
                        )
                        self.transaction_repo.create_transaction(y_tx)
                        yield_tx_id = y_tx.id
                holding.quantity = Decimal("0.0000")
                holding.status = "closed"

            trade = InvestmentTrade(
                id=uuid4(),
                holding_id=holding.id,
                user_id=user.id,
                side=data.side,
                quantity=_qq(data.quantity),
                unit_price=_qm(data.unit_price),
                fee=_qm(data.fee),
                realized_pnl=realized_pnl,
                trade_date=t_date,
                settlement_account_id=account.id if account is not None else None,
                capital_tx_id=capital_tx_id,
                yield_tx_id=yield_tx_id,
                note=data.note,
                created_at=now,
            )
            self.investment_repo.add_trade(trade)
            holding.updated_at = now
            self.db.flush()
            self.db.commit()
        except AppError:
            self.db.rollback()
            raise

        self.db.refresh(holding)
        return TradeResponse(
            holding=self._to_holding_read(holding, today),
            trade=InvestmentTradeRead.model_validate(trade),
            account_balance_after=new_balance,
        )
