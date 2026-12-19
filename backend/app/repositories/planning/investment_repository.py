from datetime import date
from decimal import Decimal
from uuid import UUID

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.investment import (
    InvestmentHolding,
    InvestmentTrade,
    MarketCatalog,
    MarketPriceHistory,
)
from app.repositories.base import BaseRepository


class InvestmentRepository(BaseRepository[InvestmentHolding]):
    def __init__(self, db: Session) -> None:
        super().__init__(db)

    # ------------------------------------------------------------------
    # Market Catalog & Price History
    # ------------------------------------------------------------------
    def list_market_catalog(self, asset_class: str | None = None) -> list[MarketCatalog]:
        stmt = select(MarketCatalog)
        if asset_class is not None:
            stmt = stmt.where(MarketCatalog.asset_class == asset_class)
        stmt = stmt.order_by(MarketCatalog.asset_class.asc(), MarketCatalog.symbol.asc())
        return list(self.db.scalars(stmt).all())

    def get_catalog_by_id(self, catalog_id: UUID) -> MarketCatalog | None:
        return self.db.scalar(select(MarketCatalog).where(MarketCatalog.id == catalog_id))

    def get_catalog_by_symbol(self, symbol: str) -> MarketCatalog | None:
        return self.db.scalar(
            select(MarketCatalog).where(func.upper(MarketCatalog.symbol) == symbol.strip().upper())
        )

    def get_price_history(
        self,
        catalog_id: UUID,
        limit_months: int | None = None,
        since_date: date | None = None,
    ) -> list[MarketPriceHistory]:
        stmt = select(MarketPriceHistory).where(MarketPriceHistory.catalog_id == catalog_id)
        if since_date is not None:
            stmt = stmt.where(MarketPriceHistory.price_date >= since_date)
        stmt = stmt.order_by(MarketPriceHistory.price_date.asc())
        rows = list(self.db.scalars(stmt).all())
        if since_date is None and limit_months is not None and len(rows) > limit_months:
            return rows[-limit_months:]
        return rows

    # ------------------------------------------------------------------
    # Holdings
    # ------------------------------------------------------------------
    def create_holding(self, holding: InvestmentHolding) -> InvestmentHolding:
        self.db.add(holding)
        self.db.flush()
        return holding

    def get_holding_by_id(
        self, holding_id: UUID, user_id: UUID, for_update: bool = False
    ) -> InvestmentHolding | None:
        stmt = select(InvestmentHolding).where(
            InvestmentHolding.id == holding_id,
            InvestmentHolding.user_id == user_id,
        )
        if for_update:
            stmt = stmt.with_for_update()
        return self.db.scalar(stmt)

    def list_holdings(
        self,
        user_id: UUID,
        *,
        asset_type: str | None = None,
        status: str | None = None,
    ) -> list[InvestmentHolding]:
        stmt = select(InvestmentHolding).where(InvestmentHolding.user_id == user_id)
        if asset_type is not None:
            stmt = stmt.where(InvestmentHolding.asset_type == asset_type)
        if status is not None:
            stmt = stmt.where(InvestmentHolding.status == status)
        stmt = stmt.order_by(
            case((InvestmentHolding.status == "active", 0), else_=1).asc(),
            InvestmentHolding.created_at.desc(),
        )
        return list(self.db.scalars(stmt).all())

    def delete_holding(self, holding: InvestmentHolding) -> None:
        self.db.delete(holding)
        self.db.flush()

    # ------------------------------------------------------------------
    # Trades
    # ------------------------------------------------------------------
    def add_trade(self, trade: InvestmentTrade) -> InvestmentTrade:
        self.db.add(trade)
        self.db.flush()
        return trade

    def list_trades_by_holding(self, holding_id: UUID) -> list[InvestmentTrade]:
        stmt = (
            select(InvestmentTrade)
            .where(InvestmentTrade.holding_id == holding_id)
            .order_by(InvestmentTrade.trade_date.desc(), InvestmentTrade.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def sum_realized_pnl_by_user(self, user_id: UUID) -> Decimal:
        stmt = select(func.coalesce(func.sum(InvestmentTrade.realized_pnl), 0)).where(
            InvestmentTrade.user_id == user_id,
            InvestmentTrade.side.in_(("sell", "settle")),
        )
        val = self.db.scalar(stmt)
        return Decimal(str(val)) if val is not None else Decimal("0.00")

    def sum_realized_pnl_by_holding(self, holding_id: UUID) -> Decimal:
        stmt = select(func.coalesce(func.sum(InvestmentTrade.realized_pnl), 0)).where(
            InvestmentTrade.holding_id == holding_id,
            InvestmentTrade.side.in_(("sell", "settle")),
        )
        val = self.db.scalar(stmt)
        return Decimal(str(val)) if val is not None else Decimal("0.00")
