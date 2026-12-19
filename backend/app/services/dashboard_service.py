from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.datetime_utils import (
    compute_next_cycle_date,
    get_month_bounds,
    get_previous_custom_period,
    get_user_today,
    list_recent_month_windows,
)
from app.core.errors import AppError, round_currency
from app.models.account import Account
from app.models.user import User
from app.repositories import (
    AccountRepository,
    BudgetRepository,
    CurrencyRepository,
    GoalRepository,
    LoanRepository,
    NotificationRepository,
)
from app.repositories.accounts.dashboard_repository import DashboardRepository
from app.schemas.budget import BudgetRead
from app.schemas.dashboard import (
    BreakdownKind,
    DashboardAccountsSummaryRead,
    DashboardAssetAllocationItem,
    DashboardAssetAllocationRead,
    DashboardBreakdownResponse,
    DashboardCashflowComparisonRead,
    DashboardCashflowSummaryRead,
    DashboardCategoryBreakdownItem,
    DashboardCurrentBudgetRead,
    DashboardDailyCashflowPoint,
    DashboardExpenseBreakdownRead,
    DashboardFxWarningsRead,
    DashboardGoalsSummaryRead,
    DashboardMerchantBreakdownItem,
    DashboardMonthlyCashflowPoint,
    DashboardNetWorthPoint,
    DashboardOverviewResponse,
    DashboardPacingRead,
    DashboardPendingImportsRead,
    DashboardPeriodRead,
    DashboardRecentActivityItem,
    DashboardTagBreakdownItem,
    DashboardTrendsResponse,
    DashboardUpcomingCreditCardItem,
)
from app.schemas.goal import GoalRead
from app.services.budget_service import BudgetService


LIQUID_ACCOUNT_KINDS = frozenset({"cash", "bank", "e_wallet"})
MAX_OVERVIEW_CATEGORIES = 5
MAX_OVERVIEW_GOALS = 4
MAX_BREAKDOWN_MERCHANTS = 10


class DashboardServiceError(AppError):
    def __init__(self, message: str, status_code: int = 400, code: str = "DASHBOARD_ERROR"):
        super().__init__(code=code, status_code=status_code, message=message)


class DashboardValidationError(DashboardServiceError):
    def __init__(self, message: str = "Invalid dashboard parameters"):
        super().__init__(message=message, status_code=422, code="DASHBOARD_INVALID_PERIOD")


class _FxConverter:
    """Per-request cached FX converter using full-precision Decimal rates."""

    def __init__(
        self,
        currency_repo: CurrencyRepository,
        base_currency: str,
        preferred_type: str = "transfer_buy",
    ) -> None:
        self.currency_repo = currency_repo
        self.base_currency = base_currency.upper()
        self.preferred_type = preferred_type
        curr_obj = currency_repo.get_by_code(self.base_currency)
        self.decimal_places = curr_obj.decimal_places if curr_obj is not None else 0
        self._rate_cache: dict[str, Decimal | None] = {self.base_currency: Decimal("1")}

    def _resolve_rate(self, from_curr: str) -> Decimal | None:
        code = from_curr.upper()
        if code in self._rate_cache:
            return self._rate_cache[code]

        # 1. Direct quote
        rate = self.currency_repo.get_exchange_rate(code, self.base_currency, self.preferred_type)
        if rate is not None:
            self._rate_cache[code] = rate
            return rate

        # 2. Inverse quote
        inv = self.currency_repo.get_exchange_rate(self.base_currency, code, self.preferred_type)
        if inv is not None and inv > 0:
            computed = Decimal("1") / inv
            self._rate_cache[code] = computed
            return computed

        # 3. Cross-rate via VND (matching CurrencyRepository.convert_currency)
        rate_from_vnd = self.currency_repo.get_exchange_rate(code, "VND", self.preferred_type)
        if rate_from_vnd is None:
            inv_from = self.currency_repo.get_exchange_rate("VND", code, self.preferred_type)
            if inv_from is not None and inv_from > 0:
                rate_from_vnd = Decimal("1") / inv_from

        rate_to_vnd = self.currency_repo.get_exchange_rate(self.base_currency, "VND", self.preferred_type)
        if rate_to_vnd is None:
            inv_to = self.currency_repo.get_exchange_rate("VND", self.base_currency, self.preferred_type)
            if inv_to is not None and inv_to > 0:
                rate_to_vnd = Decimal("1") / inv_to

        if rate_from_vnd is not None and rate_to_vnd is not None and rate_to_vnd > 0:
            computed = rate_from_vnd / rate_to_vnd
            self._rate_cache[code] = computed
            return computed

        self._rate_cache[code] = None
        return None

    def convert(self, amount: Decimal, from_curr: str) -> Decimal | None:
        code = from_curr.upper()
        if code == self.base_currency:
            return round_currency(amount, self.decimal_places)
        rate = self._resolve_rate(code)
        if rate is None:
            return None
        return round_currency(amount * rate, self.decimal_places)

    def zero(self) -> Decimal:
        return round_currency(Decimal("0"), self.decimal_places)

    def round(self, amount: Decimal) -> Decimal:
        return round_currency(amount, self.decimal_places)


def _compute_percent(part: Decimal, total: Decimal) -> float:
    if total <= Decimal("0") or part <= Decimal("0"):
        return 0.0
    return float((part * Decimal("100") / total).quantize(Decimal("0.01")))


def _compute_change_percent(current: Decimal, previous: Decimal) -> float | None:
    if previous <= Decimal("0"):
        return None
    change = (current - previous) * Decimal("100") / previous
    return float(change.quantize(Decimal("0.01")))


class DashboardService:
    """Read-only aggregation service powering /api/v1/dashboard endpoints."""

    def __init__(
        self,
        db: Session | None = None,
        dashboard_repo: DashboardRepository | None = None,
        account_repo: AccountRepository | None = None,
        currency_repo: CurrencyRepository | None = None,
        budget_repo: BudgetRepository | None = None,
        goal_repo: GoalRepository | None = None,
        notification_repo: NotificationRepository | None = None,
        budget_service: BudgetService | None = None,
        loan_repo: LoanRepository | None = None,
        investment_service: Any = None,
    ) -> None:
        if dashboard_repo is not None:
            self.dashboard_repo = dashboard_repo
            self.db = db if db is not None else getattr(dashboard_repo, "db", None)
        elif db is not None:
            self.db = db
            self.dashboard_repo = DashboardRepository(db)
        else:
            raise ValueError("Either db or dashboard_repo must be provided to DashboardService")

        self.account_repo = account_repo or AccountRepository(self.db)
        self.currency_repo = currency_repo or CurrencyRepository(self.db)
        self.budget_repo = budget_repo or BudgetRepository(self.db)
        self.goal_repo = goal_repo or GoalRepository(self.db)
        self.notification_repo = notification_repo or NotificationRepository(self.db)
        self.budget_service = budget_service or BudgetService(
            db=self.db,
            budget_repo=self.budget_repo,
            notification_repo=self.notification_repo,
        )
        self.loan_repo = loan_repo
        self.investment_service = investment_service

    def get_overview(
        self,
        user: User,
        *,
        month: str | None = None,
        recent_limit: int = 5,
        as_of: date | None = None,
    ) -> DashboardOverviewResponse:
        now = datetime.now(timezone.utc)
        today = get_user_today(getattr(user, "timezone", None), as_of=as_of)

        try:
            period = get_month_bounds(today, month_str=month)
        except ValueError as exc:
            raise DashboardValidationError(str(exc)) from exc

        base_currency = (getattr(user, "default_currency", None) or "VND").upper()
        fx = _FxConverter(self.currency_repo, base_currency)

        # 1. Accounts summary, asset allocation & upcoming credit cards
        active_accounts = self.account_repo.list_by_user(user.id, include_archived=False)
        accounts_summary, asset_allocation, upcoming_cards, credit_card_debt_base = (
            self._build_accounts_blocks(active_accounts, fx, today, user_id=user.id)
        )

        # 2. Current-month daily cashflow & previous-period comparison
        daily_rows = self.dashboard_repo.get_daily_cashflow_grouped(
            user.id, period.start_date, period.end_date
        )
        prev_rows = self.dashboard_repo.get_cashflow_totals_by_currency(
            user.id, period.prev_start_date, period.prev_end_date
        )
        daily_cashflow, income_base, expense_base, fx_warnings = self._build_daily_cashflow(
            daily_rows, period.start_date, period.end_date, fx
        )
        prev_income_base, prev_expense_base = self._sum_totals_by_kind(prev_rows, fx)

        # 3. Expense breakdown (Top 5 + Other) with previous-period comparison
        cat_rows = self.dashboard_repo.get_category_breakdown_grouped(
            user.id, period.start_date, period.end_date, kind="expense"
        )
        prev_cat_rows = self.dashboard_repo.get_category_breakdown_grouped(
            user.id, period.prev_start_date, period.prev_end_date, kind="expense"
        )
        expense_breakdown = self._build_overview_expense_breakdown(cat_rows, prev_cat_rows, fx)

        # 4. Recent activity (merged transactions + transfers)
        recent_activity = self._build_recent_activity(user.id, limit=recent_limit)

        # 5. Active budget progress (strictly read-only: auto_trigger_alerts=False)
        ref_budget_date = today if period.is_current_month else period.end_date
        current_budget = self._build_current_budget(user.id, ref_budget_date)

        # 6. Goals summary (top 4 active/achieved)
        goals_summary = self._build_goals_summary(user.id)

        # 7. Pending staged imports & unread notification count
        staged_count, staged_valid_rows = self.dashboard_repo.get_pending_import_stats(user.id, now=now)
        unread_count = self.notification_repo.count_unread(user.id)

        # 8. Net cashflow, savings rate & dynamic daily pacing
        net_base = fx.round(income_base - expense_base)
        if net_base > Decimal("0"):
            net_status = "surplus"
        elif net_base < Decimal("0"):
            net_status = "deficit"
        else:
            net_status = "balanced"

        savings_rate = (
            float(((income_base - expense_base) * Decimal("100") / income_base).quantize(Decimal("0.01")))
            if income_base > Decimal("0")
            else None
        )

        true_free_cash = fx.round(
            max(Decimal("0"), accounts_summary.liquid_cash_base - credit_card_debt_base)
        )
        budget_used_pct: float | None = None
        spendable_pool = true_free_cash
        if current_budget.progress is not None:
            budget_used_pct = float(current_budget.progress.overall_percent_used)
            spendable_pool = min(true_free_cash, fx.round(current_budget.progress.total_remaining))

        daily_safe_to_spend: Decimal | None = None
        if period.is_current_month and period.days_remaining > 0:
            daily_safe_to_spend = fx.round(
                max(Decimal("0"), spendable_pool) / Decimal(period.days_remaining)
            )

        time_elapsed_pct = float(
            (Decimal(period.days_elapsed) * Decimal("100") / Decimal(period.days_in_month)).quantize(
                Decimal("0.1")
            )
        )

        cashflow_summary = DashboardCashflowSummaryRead(
            income_base=income_base,
            expense_base=expense_base,
            net_base=net_base,
            net_status=net_status,
            savings_rate_percent=savings_rate,
            comparison=DashboardCashflowComparisonRead(
                prev_income_base=prev_income_base,
                prev_expense_base=prev_expense_base,
                income_change_percent=_compute_change_percent(income_base, prev_income_base),
                expense_change_percent=_compute_change_percent(expense_base, prev_expense_base),
            ),
            pacing=DashboardPacingRead(
                time_elapsed_percent=time_elapsed_pct,
                budget_used_percent=budget_used_pct,
                true_free_cash_base=true_free_cash,
                daily_safe_to_spend_base=daily_safe_to_spend,
            ),
            fx_warnings=fx_warnings,
        )

        return DashboardOverviewResponse(
            currency=base_currency,
            generated_at=now,
            period=DashboardPeriodRead(
                month=period.month_str,
                start_date=period.start_date,
                end_date=period.end_date,
                prev_start_date=period.prev_start_date,
                prev_end_date=period.prev_end_date,
                days_elapsed=period.days_elapsed,
                days_in_month=period.days_in_month,
                days_remaining=period.days_remaining,
                is_current_month=period.is_current_month,
            ),
            accounts_summary=accounts_summary,
            cashflow_summary=cashflow_summary,
            daily_cashflow=daily_cashflow,
            expense_breakdown=expense_breakdown,
            asset_allocation=asset_allocation,
            recent_activity=recent_activity,
            current_budget=current_budget,
            goals_summary=goals_summary,
            upcoming_credit_cards=upcoming_cards,
            pending_imports=DashboardPendingImportsRead(
                staged_batch_count=staged_count,
                staged_valid_rows=staged_valid_rows,
            ),
            unread_notifications_count=unread_count,
        )

    def get_trends(
        self,
        user: User,
        *,
        months: int = 6,
        as_of: date | None = None,
    ) -> DashboardTrendsResponse:
        if months < 2 or months > 24:
            raise DashboardValidationError("months must be between 2 and 24")

        today = get_user_today(getattr(user, "timezone", None), as_of=as_of)
        windows = list_recent_month_windows(today, months)
        window_start = windows[0][1]
        window_end = windows[-1][2]

        base_currency = (getattr(user, "default_currency", None) or "VND").upper()
        fx = _FxConverter(self.currency_repo, base_currency)

        # 1. Monthly cashflow
        monthly_rows = self.dashboard_repo.get_monthly_cashflow_grouped(
            user.id, window_start, window_end
        )
        income_by_month: dict[str, Decimal] = defaultdict(lambda: Decimal("0"))
        expense_by_month: dict[str, Decimal] = defaultdict(lambda: Decimal("0"))
        excluded_tx_count = 0
        missing_currencies: set[str] = set()

        for row in monthly_rows:
            converted = fx.convert(row["total_amount"], row["currency_code"])
            if converted is None:
                excluded_tx_count += row["tx_count"]
                missing_currencies.add(row["currency_code"].upper())
                continue
            mkey = f"{row['year']:04d}-{row['month']:02d}"
            if row["kind"] == "income":
                income_by_month[mkey] += converted
            elif row["kind"] == "expense":
                expense_by_month[mkey] += converted

        monthly_points: list[DashboardMonthlyCashflowPoint] = []
        for mkey, _, _ in windows:
            inc = fx.round(income_by_month[mkey])
            exp = fx.round(expense_by_month[mkey])
            net = fx.round(inc - exp)
            rate = (
                float(((inc - exp) * Decimal("100") / inc).quantize(Decimal("0.01")))
                if inc > Decimal("0")
                else None
            )
            monthly_points.append(
                DashboardMonthlyCashflowPoint(
                    month=mkey,
                    income_base=inc,
                    expense_base=exp,
                    net_base=net,
                    savings_rate_percent=rate,
                )
            )

        # 2. Net worth history with snapshot forward-fill (carry-forward)
        all_accounts = self.account_repo.list_by_user(user.id, include_archived=True)
        snapshots = self.dashboard_repo.get_balance_snapshots_until(user.id, window_end)
        snaps_by_account: dict[UUID, list[tuple[date, Decimal]]] = defaultdict(list)
        for snap in snapshots:
            snaps_by_account[snap["account_id"]].append((snap["snapshot_date"], snap["balance"]))

        net_worth_points: list[DashboardNetWorthPoint] = []
        last_idx = len(windows) - 1
        for idx, (mkey, _, month_end) in enumerate(windows):
            is_latest = idx == last_idx
            assets = Decimal("0")
            liabilities = Decimal("0")

            for acc in all_accounts:
                acc_snaps = snaps_by_account.get(acc.id, [])
                bal: Decimal | None = None

                # Find latest snapshot on or before month_end
                for snap_date, snap_bal in acc_snaps:
                    if snap_date <= month_end:
                        bal = snap_bal
                    else:
                        break

                # For current month, align active accounts cleanly with current_balance
                if is_latest and not acc.is_archived:
                    bal = acc.current_balance
                elif is_latest and acc.is_archived:
                    bal = None

                if bal is None:
                    continue

                converted = fx.convert(bal, acc.currency_code)
                if converted is None:
                    missing_currencies.add(acc.currency_code.upper())
                    continue

                if bal < Decimal("0"):
                    liabilities += abs(converted)
                else:
                    assets += converted

            assets = fx.round(assets)
            liabilities = fx.round(liabilities)
            net_worth_points.append(
                DashboardNetWorthPoint(
                    month=mkey,
                    as_of_date=month_end,
                    total_assets_base=assets,
                    total_liabilities_base=liabilities,
                    net_worth_base=fx.round(assets - liabilities),
                )
            )

        return DashboardTrendsResponse(
            currency=base_currency,
            months=months,
            monthly_cashflow=monthly_points,
            net_worth_history=net_worth_points,
            fx_warnings=DashboardFxWarningsRead(
                excluded_tx_count=excluded_tx_count,
                missing_currencies=sorted(missing_currencies),
            ),
        )

    def get_breakdown(
        self,
        user: User,
        *,
        from_date: date,
        to_date: date,
        kind: BreakdownKind = "expense",
    ) -> DashboardBreakdownResponse:
        if to_date < from_date:
            raise DashboardValidationError("to_date must not be before from_date")
        if (to_date - from_date).days > 366 * 3:
            raise DashboardValidationError("Date range cannot exceed 3 years")

        prev_from, prev_to = get_previous_custom_period(from_date, to_date)
        base_currency = (getattr(user, "default_currency", None) or "VND").upper()
        fx = _FxConverter(self.currency_repo, base_currency)

        # Categories
        cat_rows = self.dashboard_repo.get_category_breakdown_grouped(
            user.id, from_date, to_date, kind=kind
        )
        prev_cat_rows = self.dashboard_repo.get_category_breakdown_grouped(
            user.id, prev_from, prev_to, kind=kind
        )
        by_category, total_base, prev_total_base, fx_warnings = self._build_full_category_breakdown(
            cat_rows, prev_cat_rows, fx
        )

        # Tags
        tag_rows = self.dashboard_repo.get_tag_breakdown_grouped(
            user.id, from_date, to_date, kind=kind
        )
        by_tag = self._build_tag_breakdown(tag_rows, total_base, fx)

        # Top merchants
        merchant_rows = self.dashboard_repo.get_merchant_breakdown_grouped(
            user.id, from_date, to_date, kind=kind
        )
        top_merchants = self._build_merchant_breakdown(
            merchant_rows, total_base, fx, limit=MAX_BREAKDOWN_MERCHANTS
        )

        return DashboardBreakdownResponse(
            currency=base_currency,
            kind=kind,
            from_date=from_date,
            to_date=to_date,
            prev_from_date=prev_from,
            prev_to_date=prev_to,
            total_base=total_base,
            prev_total_base=prev_total_base,
            change_percent=_compute_change_percent(total_base, prev_total_base),
            by_category=by_category,
            by_tag=by_tag,
            top_merchants=top_merchants,
            fx_warnings=fx_warnings,
        )

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------
    def _build_accounts_blocks(
        self,
        active_accounts: list[Account],
        fx: _FxConverter,
        today: date,
        user_id: UUID | None = None,
    ) -> tuple[
        DashboardAccountsSummaryRead,
        DashboardAssetAllocationRead,
        list[DashboardUpcomingCreditCardItem],
        Decimal,
    ]:
        total_assets = Decimal("0")
        total_liabilities = Decimal("0")
        liquid_cash = Decimal("0")
        credit_card_debt = Decimal("0")
        missing_rate_count = 0
        missing_currencies: set[str] = set()
        allocation_by_kind: dict[str, Decimal] = defaultdict(lambda: Decimal("0"))
        upcoming_cards: list[DashboardUpcomingCreditCardItem] = []

        for acc in active_accounts:
            converted = fx.convert(acc.current_balance, acc.currency_code)
            if converted is None:
                missing_rate_count += 1
                missing_currencies.add(acc.currency_code.upper())
            else:
                if acc.current_balance < Decimal("0"):
                    abs_debt = abs(converted)
                    total_liabilities += abs_debt
                    if acc.kind == "credit_card":
                        credit_card_debt += abs_debt
                else:
                    total_assets += converted
                    if acc.kind in LIQUID_ACCOUNT_KINDS:
                        liquid_cash += converted
                    if converted > Decimal("0"):
                        allocation_by_kind[acc.kind] += converted

            if acc.kind == "credit_card" and acc.current_balance < Decimal("0"):
                debt_raw = abs(acc.current_balance)
                next_due = (
                    compute_next_cycle_date(today, acc.due_day)
                    if acc.due_day is not None
                    else None
                )
                days_until_due = (next_due - today).days if next_due is not None else None
                utilization = (
                    float((debt_raw * Decimal("100") / acc.credit_limit).quantize(Decimal("0.1")))
                    if acc.credit_limit and acc.credit_limit > Decimal("0")
                    else None
                )
                upcoming_cards.append(
                    DashboardUpcomingCreditCardItem(
                        account_id=acc.id,
                        name=acc.name,
                        currency_code=acc.currency_code,
                        debt_amount=debt_raw,
                        debt_base=abs(converted) if converted is not None else None,
                        credit_limit=acc.credit_limit,
                        utilization_percent=utilization,
                        billing_day=acc.billing_day,
                        due_day=acc.due_day,
                        next_due_date=next_due,
                        days_until_due=days_until_due,
                    )
                )

        upcoming_cards.sort(
            key=lambda c: (
                c.days_until_due is None,
                c.days_until_due if c.days_until_due is not None else 999,
                -c.debt_amount,
            )
        )

        # Fold active investments & 2-way loans into True Net Worth (when wired)
        if user_id is not None and self.investment_service is not None:
            inv_value = self.investment_service.get_total_active_portfolio_value(user_id, today)
            if inv_value > Decimal("0"):
                total_assets += inv_value
                allocation_by_kind["investment"] += inv_value

        if user_id is not None and self.loan_repo is not None:
            for loan in self.loan_repo.list_active_by_user(user_id):
                conv_loan = fx.convert(loan.outstanding_balance, loan.currency_code)
                if conv_loan is None:
                    missing_rate_count += 1
                    missing_currencies.add(loan.currency_code.upper())
                    continue
                if loan.direction == "lending":
                    total_assets += conv_loan
                    if conv_loan > Decimal("0"):
                        allocation_by_kind["receivable"] += conv_loan
                else:
                    total_liabilities += conv_loan

        total_assets = fx.round(total_assets)
        total_liabilities = fx.round(total_liabilities)
        net_worth = fx.round(total_assets - total_liabilities)
        liquid_cash = fx.round(liquid_cash)
        credit_card_debt = fx.round(credit_card_debt)

        alloc_total = fx.round(sum(allocation_by_kind.values(), Decimal("0")))
        alloc_items = [
            DashboardAssetAllocationItem(
                kind=kind,
                amount_base=fx.round(amount),
                percent=_compute_percent(amount, alloc_total),
            )
            for kind, amount in sorted(
                allocation_by_kind.items(), key=lambda kv: kv[1], reverse=True
            )
        ]

        summary = DashboardAccountsSummaryRead(
            active_account_count=len(active_accounts),
            total_assets_base=total_assets,
            total_liabilities_base=total_liabilities,
            net_worth_base=net_worth,
            liquid_cash_base=liquid_cash,
            missing_rate_accounts_count=missing_rate_count,
            missing_currencies=sorted(missing_currencies),
        )
        allocation = DashboardAssetAllocationRead(total_base=alloc_total, items=alloc_items)
        return summary, allocation, upcoming_cards, credit_card_debt

    def _build_daily_cashflow(
        self,
        daily_rows: list[dict[str, Any]],
        start_date: date,
        end_date: date,
        fx: _FxConverter,
    ) -> tuple[list[DashboardDailyCashflowPoint], Decimal, Decimal, DashboardFxWarningsRead]:
        income_by_day: dict[date, Decimal] = defaultdict(lambda: Decimal("0"))
        expense_by_day: dict[date, Decimal] = defaultdict(lambda: Decimal("0"))
        excluded_tx_count = 0
        missing_currencies: set[str] = set()

        for row in daily_rows:
            converted = fx.convert(row["total_amount"], row["currency_code"])
            if converted is None:
                excluded_tx_count += row["tx_count"]
                missing_currencies.add(row["currency_code"].upper())
                continue
            tx_date = row["tx_date"]
            if row["kind"] == "income":
                income_by_day[tx_date] += converted
            elif row["kind"] == "expense":
                expense_by_day[tx_date] += converted

        points: list[DashboardDailyCashflowPoint] = []
        running_income = Decimal("0")
        running_expense = Decimal("0")
        cursor = start_date
        while cursor <= end_date:
            day_inc = fx.round(income_by_day[cursor])
            day_exp = fx.round(expense_by_day[cursor])
            running_income = fx.round(running_income + day_inc)
            running_expense = fx.round(running_expense + day_exp)
            points.append(
                DashboardDailyCashflowPoint(
                    date=cursor,
                    income_base=day_inc,
                    expense_base=day_exp,
                    cumulative_income_base=running_income,
                    cumulative_expense_base=running_expense,
                )
            )
            cursor += timedelta(days=1)

        warnings = DashboardFxWarningsRead(
            excluded_tx_count=excluded_tx_count,
            missing_currencies=sorted(missing_currencies),
        )
        return points, running_income, running_expense, warnings

    def _sum_totals_by_kind(
        self,
        rows: list[dict[str, Any]],
        fx: _FxConverter,
    ) -> tuple[Decimal, Decimal]:
        income = Decimal("0")
        expense = Decimal("0")
        for row in rows:
            converted = fx.convert(row["total_amount"], row["currency_code"])
            if converted is None:
                continue
            if row["kind"] == "income":
                income += converted
            elif row["kind"] == "expense":
                expense += converted
        return fx.round(income), fx.round(expense)

    def _group_category_rows(
        self,
        rows: list[dict[str, Any]],
        fx: _FxConverter,
    ) -> tuple[dict[str, dict[str, Any]], Decimal, DashboardFxWarningsRead]:
        grouped: dict[str, dict[str, Any]] = {}
        total = Decimal("0")
        excluded_tx_count = 0
        missing_currencies: set[str] = set()

        for row in rows:
            converted = fx.convert(row["total_amount"], row["currency_code"])
            if converted is None:
                excluded_tx_count += row["tx_count"]
                missing_currencies.add(row["currency_code"].upper())
                continue
            if converted <= Decimal("0"):
                continue

            cat_id = row["category_id"]
            if cat_id is not None:
                key = str(cat_id)
                label = row["category_name"] or f"Danh mục {cat_id}"
                icon = row["category_icon"]
            elif row["source"] == "goal":
                key = "__goal__"
                label = "Trích quỹ mục tiêu"
                icon = "target"
            else:
                key = "__uncategorized__"
                label = "Chưa phân loại"
                icon = None

            bucket = grouped.get(key)
            if bucket is None:
                grouped[key] = {
                    "key": key,
                    "category_id": cat_id,
                    "label": label,
                    "icon": icon,
                    "amount_base": converted,
                    "tx_count": row["tx_count"],
                }
            else:
                bucket["amount_base"] += converted
                bucket["tx_count"] += row["tx_count"]
            total += converted

        return (
            grouped,
            fx.round(total),
            DashboardFxWarningsRead(
                excluded_tx_count=excluded_tx_count,
                missing_currencies=sorted(missing_currencies),
            ),
        )

    def _build_full_category_breakdown(
        self,
        current_rows: list[dict[str, Any]],
        prev_rows: list[dict[str, Any]],
        fx: _FxConverter,
    ) -> tuple[list[DashboardCategoryBreakdownItem], Decimal, Decimal, DashboardFxWarningsRead]:
        curr_map, curr_total, warnings = self._group_category_rows(current_rows, fx)
        prev_map, prev_total, _ = self._group_category_rows(prev_rows, fx)

        sorted_entries = sorted(
            curr_map.values(),
            key=lambda e: (-e["amount_base"], e["label"]),
        )
        items: list[DashboardCategoryBreakdownItem] = []
        for entry in sorted_entries:
            amt = fx.round(entry["amount_base"])
            prev_amt = fx.round(
                prev_map[entry["key"]]["amount_base"] if entry["key"] in prev_map else Decimal("0")
            )
            items.append(
                DashboardCategoryBreakdownItem(
                    key=entry["key"],
                    category_id=entry["category_id"],
                    label=entry["label"],
                    icon=entry["icon"],
                    amount_base=amt,
                    percent=_compute_percent(amt, curr_total),
                    tx_count=entry["tx_count"],
                    prev_amount_base=prev_amt,
                    change_percent=_compute_change_percent(amt, prev_amt),
                )
            )
        return items, curr_total, prev_total, warnings

    def _build_overview_expense_breakdown(
        self,
        current_rows: list[dict[str, Any]],
        prev_rows: list[dict[str, Any]],
        fx: _FxConverter,
    ) -> DashboardExpenseBreakdownRead:
        full_items, curr_total, _, _ = self._build_full_category_breakdown(
            current_rows, prev_rows, fx
        )
        if len(full_items) <= MAX_OVERVIEW_CATEGORIES:
            return DashboardExpenseBreakdownRead(total_base=curr_total, items=full_items)

        top_items = full_items[:MAX_OVERVIEW_CATEGORIES]
        rest = full_items[MAX_OVERVIEW_CATEGORIES:]
        other_amt = fx.round(sum((i.amount_base for i in rest), Decimal("0")))
        other_prev = fx.round(sum((i.prev_amount_base for i in rest), Decimal("0")))
        other_count = sum(i.tx_count for i in rest)
        top_items.append(
            DashboardCategoryBreakdownItem(
                key="__other__",
                category_id=None,
                label="Danh mục khác",
                icon=None,
                amount_base=other_amt,
                percent=_compute_percent(other_amt, curr_total),
                tx_count=other_count,
                prev_amount_base=other_prev,
                change_percent=_compute_change_percent(other_amt, other_prev),
            )
        )
        return DashboardExpenseBreakdownRead(total_base=curr_total, items=top_items)

    def _build_tag_breakdown(
        self,
        tag_rows: list[dict[str, Any]],
        total_base: Decimal,
        fx: _FxConverter,
    ) -> list[DashboardTagBreakdownItem]:
        grouped: dict[int, dict[str, Any]] = {}
        for row in tag_rows:
            converted = fx.convert(row["total_amount"], row["currency_code"])
            if converted is None or converted <= Decimal("0"):
                continue
            tid = row["tag_id"]
            if tid not in grouped:
                grouped[tid] = {
                    "tag_id": tid,
                    "name": row["tag_name"],
                    "color": row["tag_color"],
                    "amount_base": converted,
                    "tx_count": row["tx_count"],
                }
            else:
                grouped[tid]["amount_base"] += converted
                grouped[tid]["tx_count"] += row["tx_count"]

        sorted_tags = sorted(grouped.values(), key=lambda t: (-t["amount_base"], t["name"]))
        return [
            DashboardTagBreakdownItem(
                tag_id=t["tag_id"],
                name=t["name"],
                color=t["color"],
                amount_base=fx.round(t["amount_base"]),
                percent=_compute_percent(t["amount_base"], total_base),
                tx_count=t["tx_count"],
            )
            for t in sorted_tags
        ]

    def _build_merchant_breakdown(
        self,
        merchant_rows: list[dict[str, Any]],
        total_base: Decimal,
        fx: _FxConverter,
        *,
        limit: int = 10,
    ) -> list[DashboardMerchantBreakdownItem]:
        grouped: dict[str, dict[str, Any]] = {}
        for row in merchant_rows:
            converted = fx.convert(row["total_amount"], row["currency_code"])
            if converted is None or converted <= Decimal("0"):
                continue
            merchant_key = row["merchant"].lower()
            if merchant_key not in grouped:
                grouped[merchant_key] = {
                    "merchant": row["merchant"],
                    "amount_base": converted,
                    "tx_count": row["tx_count"],
                }
            else:
                grouped[merchant_key]["amount_base"] += converted
                grouped[merchant_key]["tx_count"] += row["tx_count"]

        sorted_merchants = sorted(
            grouped.values(), key=lambda m: (-m["amount_base"], m["merchant"])
        )[:limit]
        return [
            DashboardMerchantBreakdownItem(
                merchant=m["merchant"],
                amount_base=fx.round(m["amount_base"]),
                percent=_compute_percent(m["amount_base"], total_base),
                tx_count=m["tx_count"],
            )
            for m in sorted_merchants
        ]

    def _build_recent_activity(
        self,
        user_id: UUID,
        *,
        limit: int = 5,
    ) -> list[DashboardRecentActivityItem]:
        txs = self.dashboard_repo.get_recent_transactions_with_meta(user_id, limit=limit)
        transfers = self.dashboard_repo.get_recent_transfers_with_meta(user_id, limit=limit)

        merged: list[DashboardRecentActivityItem] = []
        for tx in txs:
            merged.append(
                DashboardRecentActivityItem(
                    id=f"tx-{tx['id']}",
                    raw_id=tx["id"],
                    entry_type="income" if tx["kind"] == "income" else "expense",
                    transaction_date=tx["transaction_date"],
                    created_at=tx["created_at"],
                    amount=Decimal(str(tx["amount"])),
                    currency_code=tx["currency_code"],
                    account_id=tx["account_id"],
                    account_name=tx["account_name"],
                    category_id=tx["category_id"],
                    category_name=tx["category_name"],
                    merchant=tx["merchant"],
                    description=tx["description"],
                    source=tx["source"],
                )
            )
        for tr in transfers:
            merged.append(
                DashboardRecentActivityItem(
                    id=f"tr-{tr['id']}",
                    raw_id=tr["id"],
                    entry_type="transfer",
                    transaction_date=tr["transaction_date"],
                    created_at=tr["created_at"],
                    amount=Decimal(str(tr["amount"])),
                    currency_code=tr["currency_code"],
                    to_amount=Decimal(str(tr["to_amount"])),
                    to_currency_code=tr["to_currency_code"],
                    from_account_id=tr["from_account_id"],
                    from_account_name=tr["from_account_name"],
                    to_account_id=tr["to_account_id"],
                    to_account_name=tr["to_account_name"],
                    purpose=tr["purpose"],
                    description=tr["description"],
                )
            )

        merged.sort(key=lambda item: (item.transaction_date, item.created_at), reverse=True)
        return merged[:limit]

    def _build_current_budget(
        self,
        user_id: UUID,
        ref_date: date,
    ) -> DashboardCurrentBudgetRead:
        active_budgets = self.budget_repo.list_budgets(
            user_id=user_id, status="active", offset=0, limit=100
        )
        if not active_budgets:
            return DashboardCurrentBudgetRead(budget=None, progress=None, other_active_count=0)

        covering = [b for b in active_budgets if b.start_date <= ref_date <= b.end_date]
        chosen = next((b for b in covering if b.period_type == "monthly"), None)
        if chosen is None and covering:
            chosen = covering[0]

        if chosen is None:
            return DashboardCurrentBudgetRead(
                budget=None,
                progress=None,
                other_active_count=len(active_budgets),
            )

        # Strictly read-only: do not mutate alert events or commit on GET /dashboard
        progress = self.budget_service.calculate_progress(
            user_id, chosen.id, auto_trigger_alerts=False
        )
        return DashboardCurrentBudgetRead(
            budget=BudgetRead.model_validate(chosen),
            progress=progress,
            other_active_count=max(0, len(active_budgets) - 1),
        )

    def _build_goals_summary(self, user_id: UUID) -> DashboardGoalsSummaryRead:
        goals = self.goal_repo.list_by_user(user_id)
        visible = [g for g in goals if g.status in ("active", "achieved")]
        active = [g for g in goals if g.status == "active"]

        total_saved = sum((g.current_amount for g in active), Decimal("0.00"))
        total_target = sum((g.target_amount for g in active), Decimal("0.00"))

        return DashboardGoalsSummaryRead(
            total_active_count=len(active),
            total_saved_amount=total_saved,
            total_target_amount=total_target,
            items=[GoalRead.model_validate(g) for g in visible[:MAX_OVERVIEW_GOALS]],
        )
