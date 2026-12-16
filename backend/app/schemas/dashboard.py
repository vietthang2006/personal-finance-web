from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.budget import BudgetProgressRead, BudgetRead
from app.schemas.goal import GoalRead


NetStatus = Literal["surplus", "deficit", "balanced"]
BreakdownKind = Literal["expense", "income"]
RecentEntryType = Literal["income", "expense", "transfer"]


class DashboardPeriodRead(BaseModel):
    month: str
    start_date: date
    end_date: date
    prev_start_date: date
    prev_end_date: date
    days_elapsed: int
    days_in_month: int
    days_remaining: int
    is_current_month: bool


class DashboardAccountsSummaryRead(BaseModel):
    active_account_count: int
    total_assets_base: Decimal
    total_liabilities_base: Decimal
    net_worth_base: Decimal
    liquid_cash_base: Decimal
    missing_rate_accounts_count: int = 0
    missing_currencies: list[str] = Field(default_factory=list)


class DashboardCashflowComparisonRead(BaseModel):
    prev_income_base: Decimal
    prev_expense_base: Decimal
    income_change_percent: float | None = None
    expense_change_percent: float | None = None


class DashboardPacingRead(BaseModel):
    time_elapsed_percent: float
    budget_used_percent: float | None = None
    true_free_cash_base: Decimal
    daily_safe_to_spend_base: Decimal | None = None


class DashboardFxWarningsRead(BaseModel):
    excluded_tx_count: int = 0
    missing_currencies: list[str] = Field(default_factory=list)


class DashboardCashflowSummaryRead(BaseModel):
    income_base: Decimal
    expense_base: Decimal
    net_base: Decimal
    net_status: NetStatus
    savings_rate_percent: float | None = None
    comparison: DashboardCashflowComparisonRead
    pacing: DashboardPacingRead
    fx_warnings: DashboardFxWarningsRead


class DashboardDailyCashflowPoint(BaseModel):
    date: date
    income_base: Decimal
    expense_base: Decimal
    cumulative_income_base: Decimal
    cumulative_expense_base: Decimal


class DashboardCategoryBreakdownItem(BaseModel):
    key: str
    category_id: int | None = None
    label: str
    icon: str | None = None
    amount_base: Decimal
    percent: float
    tx_count: int
    prev_amount_base: Decimal = Decimal("0")
    change_percent: float | None = None


class DashboardExpenseBreakdownRead(BaseModel):
    total_base: Decimal
    items: list[DashboardCategoryBreakdownItem] = Field(default_factory=list)


class DashboardAssetAllocationItem(BaseModel):
    kind: str
    amount_base: Decimal
    percent: float


class DashboardAssetAllocationRead(BaseModel):
    total_base: Decimal
    items: list[DashboardAssetAllocationItem] = Field(default_factory=list)


class DashboardRecentActivityItem(BaseModel):
    id: str
    raw_id: UUID
    entry_type: RecentEntryType
    transaction_date: date
    created_at: datetime
    amount: Decimal
    currency_code: str
    to_amount: Decimal | None = None
    to_currency_code: str | None = None
    account_id: UUID | None = None
    account_name: str | None = None
    from_account_id: UUID | None = None
    from_account_name: str | None = None
    to_account_id: UUID | None = None
    to_account_name: str | None = None
    category_id: int | None = None
    category_name: str | None = None
    merchant: str | None = None
    description: str | None = None
    purpose: str | None = None
    source: str | None = None


class DashboardCurrentBudgetRead(BaseModel):
    budget: BudgetRead | None = None
    progress: BudgetProgressRead | None = None
    other_active_count: int = 0


class DashboardGoalsSummaryRead(BaseModel):
    total_active_count: int = 0
    total_saved_amount: Decimal = Decimal("0.00")
    total_target_amount: Decimal = Decimal("0.00")
    items: list[GoalRead] = Field(default_factory=list)


class DashboardUpcomingCreditCardItem(BaseModel):
    account_id: UUID
    name: str
    currency_code: str
    debt_amount: Decimal
    debt_base: Decimal | None = None
    credit_limit: Decimal | None = None
    utilization_percent: float | None = None
    billing_day: int | None = None
    due_day: int | None = None
    next_due_date: date | None = None
    days_until_due: int | None = None


class DashboardPendingImportsRead(BaseModel):
    staged_batch_count: int = 0
    staged_valid_rows: int = 0


class DashboardOverviewResponse(BaseModel):
    currency: str
    generated_at: datetime
    period: DashboardPeriodRead
    accounts_summary: DashboardAccountsSummaryRead
    cashflow_summary: DashboardCashflowSummaryRead
    daily_cashflow: list[DashboardDailyCashflowPoint] = Field(default_factory=list)
    expense_breakdown: DashboardExpenseBreakdownRead
    asset_allocation: DashboardAssetAllocationRead
    recent_activity: list[DashboardRecentActivityItem] = Field(default_factory=list)
    current_budget: DashboardCurrentBudgetRead
    goals_summary: DashboardGoalsSummaryRead
    upcoming_credit_cards: list[DashboardUpcomingCreditCardItem] = Field(default_factory=list)
    pending_imports: DashboardPendingImportsRead
    unread_notifications_count: int = 0


class DashboardMonthlyCashflowPoint(BaseModel):
    month: str
    income_base: Decimal
    expense_base: Decimal
    net_base: Decimal
    savings_rate_percent: float | None = None


class DashboardNetWorthPoint(BaseModel):
    month: str
    as_of_date: date
    total_assets_base: Decimal
    total_liabilities_base: Decimal
    net_worth_base: Decimal


class DashboardTrendsResponse(BaseModel):
    currency: str
    months: int
    monthly_cashflow: list[DashboardMonthlyCashflowPoint] = Field(default_factory=list)
    net_worth_history: list[DashboardNetWorthPoint] = Field(default_factory=list)
    fx_warnings: DashboardFxWarningsRead


class DashboardTagBreakdownItem(BaseModel):
    tag_id: int
    name: str
    color: str
    amount_base: Decimal
    percent: float
    tx_count: int


class DashboardMerchantBreakdownItem(BaseModel):
    merchant: str
    amount_base: Decimal
    percent: float
    tx_count: int


class DashboardBreakdownResponse(BaseModel):
    currency: str
    kind: BreakdownKind
    from_date: date
    to_date: date
    prev_from_date: date
    prev_to_date: date
    total_base: Decimal
    prev_total_base: Decimal
    change_percent: float | None = None
    by_category: list[DashboardCategoryBreakdownItem] = Field(default_factory=list)
    by_tag: list[DashboardTagBreakdownItem] = Field(default_factory=list)
    top_merchants: list[DashboardMerchantBreakdownItem] = Field(default_factory=list)
    fx_warnings: DashboardFxWarningsRead
