import uuid
from datetime import date, datetime
from decimal import Decimal
from uuid import UUID as UUIDType

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class MarketCatalog(Base):
    __tablename__ = "market_catalog"
    __table_args__ = (
        CheckConstraint(
            "asset_class IN ('gold', 'stock', 'fund', 'bank_rate')",
            name="ck_market_catalog_asset_class",
        ),
    )

    id: Mapped[UUIDType] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    symbol: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    asset_class: Mapped[str] = mapped_column(String(20), nullable=False)
    unit: Mapped[str] = mapped_column(String(30), nullable=False)
    currency_code: Mapped[str] = mapped_column(
        String(3), ForeignKey("currencies.code", ondelete="RESTRICT"), nullable=False, server_default="VND"
    )
    buy_price: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    sell_price: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    annual_rate: Mapped[Decimal | None] = mapped_column(Numeric(8, 4), nullable=True)
    term_months: Mapped[int | None] = mapped_column(Integer, nullable=True)
    expected_return_annual: Mapped[Decimal] = mapped_column(
        Numeric(8, 4), nullable=False, server_default="0"
    )
    volatility_annual: Mapped[Decimal] = mapped_column(
        Numeric(8, 4), nullable=False, server_default="0"
    )
    source: Mapped[str] = mapped_column(String(40), nullable=False, server_default="seed_baseline")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class MarketPriceHistory(Base):
    __tablename__ = "market_price_history"
    __table_args__ = (CheckConstraint("price > 0", name="ck_market_price_history_positive"),)

    catalog_id: Mapped[UUIDType] = mapped_column(
        UUID(as_uuid=True), ForeignKey("market_catalog.id", ondelete="CASCADE"), primary_key=True
    )
    price_date: Mapped[date] = mapped_column(Date, primary_key=True)
    price: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)


class InvestmentHolding(Base):
    __tablename__ = "investment_holdings"
    __table_args__ = (
        CheckConstraint(
            "asset_type IN ('term_deposit', 'gold', 'stock', 'fund')",
            name="ck_investment_holdings_asset_type",
        ),
        CheckConstraint("quantity >= 0", name="ck_investment_holdings_nonneg_qty"),
        CheckConstraint("avg_cost >= 0", name="ck_investment_holdings_nonneg_cost"),
        CheckConstraint("status IN ('active', 'closed')", name="ck_investment_holdings_status"),
        Index("ix_investment_holdings_user_status", "user_id", "status", "asset_type"),
    )

    id: Mapped[UUIDType] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[UUIDType] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    catalog_id: Mapped[UUIDType | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("market_catalog.id", ondelete="SET NULL"), nullable=True
    )
    asset_type: Mapped[str] = mapped_column(String(20), nullable=False)
    symbol: Mapped[str | None] = mapped_column(String(30), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    unit: Mapped[str] = mapped_column(String(30), nullable=False, server_default="đơn vị")
    currency_code: Mapped[str] = mapped_column(
        String(3), ForeignKey("currencies.code", ondelete="RESTRICT"), nullable=False, server_default="VND"
    )
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False, server_default="0")
    avg_cost: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, server_default="0")
    manual_price: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    interest_rate: Mapped[Decimal | None] = mapped_column(Numeric(8, 4), nullable=True)
    term_months: Mapped[int | None] = mapped_column(Integer, nullable=True)
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    maturity_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    bank_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    status: Mapped[str] = mapped_column(String(12), nullable=False, server_default="active")
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class InvestmentTrade(Base):
    __tablename__ = "investment_trades"
    __table_args__ = (
        CheckConstraint("side IN ('buy', 'sell', 'settle')", name="ck_investment_trades_side"),
        CheckConstraint("quantity > 0", name="ck_investment_trades_positive_qty"),
        CheckConstraint("unit_price >= 0", name="ck_investment_trades_nonneg_price"),
        CheckConstraint("fee >= 0", name="ck_investment_trades_nonneg_fee"),
        Index("ix_investment_trades_holding_date", "holding_id", "trade_date"),
    )

    id: Mapped[UUIDType] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    holding_id: Mapped[UUIDType] = mapped_column(
        UUID(as_uuid=True), ForeignKey("investment_holdings.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[UUIDType] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    side: Mapped[str] = mapped_column(String(12), nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    fee: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, server_default="0")
    realized_pnl: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, server_default="0")
    trade_date: Mapped[date] = mapped_column(Date, nullable=False)
    settlement_account_id: Mapped[UUIDType | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="RESTRICT"), nullable=True
    )
    capital_tx_id: Mapped[UUIDType | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True
    )
    yield_tx_id: Mapped[UUIDType | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True
    )
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
