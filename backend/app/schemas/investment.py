from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


AssetClass = Literal["gold", "stock", "fund", "bank_rate"]
AssetType = Literal["term_deposit", "gold", "stock", "fund"]
HoldingStatus = Literal["active", "closed"]
TradeSide = Literal["buy", "sell", "settle"]
StrategyPreset = Literal["conservative", "balanced", "growth", "custom"]


# ----------------------------------------------------------------------
# Market Catalog & Price History
# ----------------------------------------------------------------------
class MarketCatalogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    symbol: str
    name: str
    asset_class: AssetClass
    unit: str
    currency_code: str
    buy_price: Decimal | None = None
    sell_price: Decimal | None = None
    annual_rate: Decimal | None = None
    term_months: int | None = None
    expected_return_annual: Decimal
    volatility_annual: Decimal
    source: str
    updated_at: datetime


class MarketPricePoint(BaseModel):
    price_date: date
    price: Decimal


class MarketHistoryResponse(BaseModel):
    symbol: str
    name: str
    asset_class: AssetClass
    unit: str
    granularity: Literal["daily", "monthly"] = "daily"
    points: list[MarketPricePoint]


class PortfolioHistoryPoint(BaseModel):
    as_of_date: date
    total_value: Decimal
    total_cost_basis: Decimal
    unrealized_pnl: Decimal
    unrealized_pnl_pct: float


class PortfolioHistoryResponse(BaseModel):
    currency: str
    months: int
    days: int | None = None
    granularity: Literal["daily", "monthly"] = "monthly"
    points: list[PortfolioHistoryPoint]


class HoldingHistoryPoint(BaseModel):
    as_of_date: date
    unit_price: Decimal
    total_value: Decimal
    cost_basis: Decimal
    pnl: Decimal


class HoldingHistoryResponse(BaseModel):
    holding_id: UUID
    symbol: str | None = None
    name: str
    asset_type: AssetType
    unit: str
    currency_code: str
    purchase_date: date | None = None
    granularity: Literal["daily", "monthly"] = "daily"
    points: list[HoldingHistoryPoint]


class MarketSyncResult(BaseModel):
    updated_symbols: list[str]
    updated_count: int
    skipped_cooldown: bool
    errors: list[str]
    synced_at: datetime
    message: str


class MarketCatalogAdminUpdate(BaseModel):
    buy_price: Decimal | None = Field(default=None, gt=0, max_digits=18, decimal_places=2)
    sell_price: Decimal | None = Field(default=None, gt=0, max_digits=18, decimal_places=2)
    annual_rate: Decimal | None = Field(default=None, ge=0, le=100, max_digits=8, decimal_places=4)
    expected_return_annual: Decimal | None = Field(default=None, ge=Decimal("-0.5"), le=Decimal("1.0"))
    volatility_annual: Decimal | None = Field(default=None, ge=Decimal("0"), le=Decimal("1.0"))


# ----------------------------------------------------------------------
# Holdings & Trades
# ----------------------------------------------------------------------
class HoldingCreate(BaseModel):
    catalog_symbol: str | None = Field(default=None, max_length=30)
    asset_type: AssetType
    symbol: str | None = Field(default=None, max_length=30)
    name: str | None = Field(default=None, min_length=1, max_length=120)
    unit: str | None = Field(default=None, max_length=30)
    currency_code: str = Field(default="VND", min_length=3, max_length=3)
    quantity: Decimal = Field(default=Decimal("1"), gt=0, max_digits=18, decimal_places=4)
    unit_cost: Decimal = Field(gt=0, max_digits=18, decimal_places=2)
    fee: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    manual_price: Decimal | None = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    # Term deposit specific fields
    interest_rate: Decimal | None = Field(default=None, ge=0, le=100, max_digits=8, decimal_places=4)
    term_months: int | None = Field(default=None, ge=1, le=240)
    start_date: date | None = None
    maturity_date: date | None = None
    bank_name: str | None = Field(default=None, max_length=120)
    # Optional wallet debit (capital transfer, excluded from Budget)
    deduct_from_account: bool = False
    account_id: UUID | None = None
    trade_date: date | None = None
    note: str | None = Field(default=None, max_length=1000)

    @field_validator("currency_code")
    @classmethod
    def upper_currency(cls, v: str) -> str:
        return v.strip().upper()

    @model_validator(mode="after")
    def validate_rules(self) -> "HoldingCreate":
        if self.deduct_from_account and self.account_id is None:
            raise ValueError("account_id is required when deduct_from_account is true")
        if not self.catalog_symbol and not (self.name and self.name.strip()):
            raise ValueError("Either catalog_symbol or name is required")
        if self.asset_type == "term_deposit" and self.quantity != Decimal("1"):
            # Treat term deposit principal as unit_cost * quantity if user passes 1; keep unit_cost as total principal
            pass
        return self


class HoldingUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    manual_price: Decimal | None = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    interest_rate: Decimal | None = Field(default=None, ge=0, le=100, max_digits=8, decimal_places=4)
    maturity_date: date | None = None
    bank_name: str | None = Field(default=None, max_length=120)
    note: str | None = Field(default=None, max_length=1000)


class TradeCreate(BaseModel):
    side: TradeSide
    quantity: Decimal = Field(gt=0, max_digits=18, decimal_places=4)
    unit_price: Decimal = Field(ge=0, max_digits=18, decimal_places=2)
    fee: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    trade_date: date | None = None
    settlement_account_id: UUID | None = None
    note: str | None = Field(default=None, max_length=500)


class InvestmentTradeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    holding_id: UUID
    side: TradeSide
    quantity: Decimal
    unit_price: Decimal
    fee: Decimal
    realized_pnl: Decimal
    trade_date: date
    settlement_account_id: UUID | None = None
    capital_tx_id: UUID | None = None
    yield_tx_id: UUID | None = None
    note: str | None = None
    created_at: datetime


class HoldingRead(BaseModel):
    id: UUID
    user_id: UUID
    catalog_id: UUID | None = None
    asset_type: AssetType
    symbol: str | None = None
    name: str
    unit: str
    currency_code: str
    quantity: Decimal
    avg_cost: Decimal
    manual_price: Decimal | None = None
    current_unit_price: Decimal
    price_source: str
    cost_basis: Decimal
    current_value: Decimal
    accrued_interest: Decimal = Decimal("0.00")
    unrealized_pnl: Decimal
    unrealized_pnl_pct: float
    realized_pnl: Decimal = Decimal("0.00")
    interest_rate: Decimal | None = None
    term_months: int | None = None
    start_date: date | None = None
    maturity_date: date | None = None
    bank_name: str | None = None
    status: HoldingStatus
    note: str | None = None
    created_at: datetime
    updated_at: datetime


class HoldingDetailRead(HoldingRead):
    trades: list[InvestmentTradeRead] = Field(default_factory=list)


class AllocationItem(BaseModel):
    asset_type: AssetType
    amount: Decimal
    percent: float


class PortfolioSummaryResponse(BaseModel):
    currency: str
    total_cost_basis: Decimal
    total_current_value: Decimal
    total_unrealized_pnl: Decimal
    total_unrealized_pnl_pct: float
    total_realized_pnl: Decimal
    active_holding_count: int
    allocation: list[AllocationItem]
    top_movers: list[HoldingRead]  # sorted by abs VND unrealized_pnl


class TradeResponse(BaseModel):
    holding: HoldingRead
    trade: InvestmentTradeRead
    account_balance_after: Decimal | None = None


# ----------------------------------------------------------------------
# Strategy Simulation (Monte Carlo GBM + DCA + Rebalancing + Backtest)
# ----------------------------------------------------------------------
class AllocationWeights(BaseModel):
    savings_pct: float = Field(ge=0, le=100)
    gold_pct: float = Field(ge=0, le=100)
    equity_pct: float = Field(ge=0, le=100)

    @model_validator(mode="after")
    def check_sum_100(self) -> "AllocationWeights":
        total = self.savings_pct + self.gold_pct + self.equity_pct
        if abs(total - 100.0) > 0.01:
            raise ValueError(f"Allocation weights must sum to 100% (got {total:.2f}%)")
        return self


class CustomAssetAllocation(BaseModel):
    symbol: str = Field(min_length=1, max_length=30)
    weight_pct: float = Field(gt=0, le=100)


class SimulationRequest(BaseModel):
    strategy: StrategyPreset = "balanced"
    weights: AllocationWeights | None = None
    custom_allocations: list[CustomAssetAllocation] | None = Field(default=None, min_length=1, max_length=12)
    initial_capital: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    include_existing_portfolio: bool = True
    monthly_dca: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    years: int = Field(default=3, ge=1, le=20)
    annual_rebalance: bool = True
    n_simulations: int = Field(default=1000, ge=100, le=2000)
    random_seed: int | None = Field(default=42)
    target_net_worth: Decimal | None = Field(default=None, gt=0, max_digits=18, decimal_places=2)
    # Optional overrides for 3-bucket preset symbols (defaults: TCB_12M, NHAN_9999, E1VFVN30)
    savings_symbol: str = "TCB_12M"
    gold_symbol: str = "NHAN_9999"
    equity_symbol: str = "E1VFVN30"
    savings_rate_override: float | None = Field(default=None, ge=0, le=30)

    @model_validator(mode="after")
    def validate_custom(self) -> "SimulationRequest":
        if self.custom_allocations is not None:
            total = sum(a.weight_pct for a in self.custom_allocations)
            if abs(total - 100.0) > 0.01:
                raise ValueError(f"custom_allocations weights must sum to 100% (got {total:.2f}%)")
            seen: set[str] = set()
            for item in self.custom_allocations:
                sym = item.symbol.strip().upper()
                if sym in seen:
                    raise ValueError(f"Duplicate symbol '{sym}' in custom_allocations")
                seen.add(sym)
                item.symbol = sym
            return self
        if self.strategy == "custom" and self.weights is None:
            raise ValueError("weights or custom_allocations is required when strategy is 'custom'")
        return self


class SimulationPercentilePoint(BaseModel):
    month: int
    label_date: date
    contributed_capital: Decimal
    p10_value: Decimal
    p50_value: Decimal
    p90_value: Decimal
    savings_benchmark_value: Decimal
    cash_only_net_worth: Decimal
    projected_net_worth_p10: Decimal
    projected_net_worth_p50: Decimal
    projected_net_worth_p90: Decimal
    projected_debt_remaining: Decimal


class AssetAssumption(BaseModel):
    bucket: Literal["savings", "gold", "equity"]
    symbol: str
    name: str | None = None
    unit: str | None = None
    current_unit_price: Decimal | None = None
    allocated_initial_amount: Decimal | None = None
    estimated_units: Decimal | None = None
    weight_pct: float
    expected_return_annual_pct: float
    volatility_annual_pct: float
    calibration_source: Literal["historical_series", "catalog_default", "user_override"]


class BacktestPoint(BaseModel):
    price_date: date
    contributed_capital: Decimal
    portfolio_value: Decimal
    savings_value: Decimal


class HistoricalBacktestResult(BaseModel):
    months_tested: int
    start_date: date | None = None
    end_date: date | None = None
    contributed_capital: Decimal
    final_value: Decimal
    total_return_amount: Decimal
    total_return_pct: float
    cagr_pct: float
    max_drawdown_pct: float
    points: list[BacktestPoint]


class MilestoneEstimate(BaseModel):
    target_net_worth: Decimal
    strategy_p50_month: int | None = None
    strategy_p50_date: date | None = None
    cash_only_month: int | None = None
    cash_only_date: date | None = None
    months_saved: int | None = None


class SimulationResponse(BaseModel):
    currency: str
    strategy: StrategyPreset
    weights: AllocationWeights
    annual_rebalance: bool
    n_simulations: int
    years: int
    starting_liquid_cash: Decimal
    starting_existing_portfolio: Decimal
    starting_lending_receivable: Decimal
    starting_debt_total: Decimal
    starting_net_worth: Decimal
    initial_investment_base: Decimal
    monthly_dca: Decimal
    assumptions: list[AssetAssumption]
    # Summary metrics (Median P50 vs Contributed & Benchmark)
    total_contributed: Decimal
    final_p10: Decimal
    final_p50: Decimal
    final_p90: Decimal
    final_savings_benchmark: Decimal
    total_return_p50_amount: Decimal
    total_return_p50_pct: float
    cagr_p50_pct: float
    median_max_drawdown_pct: float
    win_rate_vs_savings_pct: float
    win_rate_vs_cash_pct: float
    timeline: list[SimulationPercentilePoint]
    backtest: HistoricalBacktestResult | None = None
    milestone: MilestoneEstimate | None = None
