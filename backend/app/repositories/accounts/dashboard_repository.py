from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import extract, func, select
from sqlalchemy.orm import Session, aliased

from app.models.account import Account, AccountBalanceHistory
from app.models.import_batch import ImportBatch
from app.models.transaction import (
    NON_CASHFLOW_SOURCES,
    Tag,
    Transaction,
    TransactionCategory,
    TransactionTag,
    Transfer,
)


class DashboardRepository:
    """Read-only SQL aggregation repository for personal finance dashboard endpoints."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_daily_cashflow_grouped(
        self,
        user_id: UUID,
        start_date: date,
        end_date: date,
    ) -> list[dict[str, Any]]:
        stmt = (
            select(
                Transaction.transaction_date.label("tx_date"),
                Account.currency_code.label("currency_code"),
                Transaction.kind.label("kind"),
                func.coalesce(func.sum(Transaction.amount), 0).label("total_amount"),
                func.count(Transaction.id).label("tx_count"),
            )
            .join(Account, Transaction.account_id == Account.id)
            .where(
                Transaction.user_id == user_id,
                Transaction.transaction_date >= start_date,
                Transaction.transaction_date <= end_date,
                Transaction.source.notin_(NON_CASHFLOW_SOURCES),
            )
            .group_by(Transaction.transaction_date, Account.currency_code, Transaction.kind)
            .order_by(Transaction.transaction_date.asc())
        )
        rows = self.db.execute(stmt).mappings().all()
        return [
            {
                "tx_date": row["tx_date"],
                "currency_code": row["currency_code"],
                "kind": row["kind"],
                "total_amount": Decimal(str(row["total_amount"])),
                "tx_count": int(row["tx_count"] or 0),
            }
            for row in rows
        ]

    def get_cashflow_totals_by_currency(
        self,
        user_id: UUID,
        start_date: date,
        end_date: date,
    ) -> list[dict[str, Any]]:
        stmt = (
            select(
                Account.currency_code.label("currency_code"),
                Transaction.kind.label("kind"),
                func.coalesce(func.sum(Transaction.amount), 0).label("total_amount"),
                func.count(Transaction.id).label("tx_count"),
            )
            .join(Account, Transaction.account_id == Account.id)
            .where(
                Transaction.user_id == user_id,
                Transaction.transaction_date >= start_date,
                Transaction.transaction_date <= end_date,
                Transaction.source.notin_(NON_CASHFLOW_SOURCES),
            )
            .group_by(Account.currency_code, Transaction.kind)
        )
        rows = self.db.execute(stmt).mappings().all()
        return [
            {
                "currency_code": row["currency_code"],
                "kind": row["kind"],
                "total_amount": Decimal(str(row["total_amount"])),
                "tx_count": int(row["tx_count"] or 0),
            }
            for row in rows
        ]

    def get_category_breakdown_grouped(
        self,
        user_id: UUID,
        start_date: date,
        end_date: date,
        *,
        kind: str = "expense",
    ) -> list[dict[str, Any]]:
        stmt = (
            select(
                Transaction.category_id.label("category_id"),
                TransactionCategory.name.label("category_name"),
                TransactionCategory.icon.label("category_icon"),
                Transaction.source.label("source"),
                Account.currency_code.label("currency_code"),
                func.coalesce(func.sum(Transaction.amount), 0).label("total_amount"),
                func.count(Transaction.id).label("tx_count"),
            )
            .join(Account, Transaction.account_id == Account.id)
            .outerjoin(
                TransactionCategory,
                Transaction.category_id == TransactionCategory.id,
            )
            .where(
                Transaction.user_id == user_id,
                Transaction.kind == kind,
                Transaction.transaction_date >= start_date,
                Transaction.transaction_date <= end_date,
                Transaction.source.notin_(NON_CASHFLOW_SOURCES),
            )
            .group_by(
                Transaction.category_id,
                TransactionCategory.name,
                TransactionCategory.icon,
                Transaction.source,
                Account.currency_code,
            )
        )
        rows = self.db.execute(stmt).mappings().all()
        return [
            {
                "category_id": row["category_id"],
                "category_name": row["category_name"],
                "category_icon": row["category_icon"],
                "source": row["source"],
                "currency_code": row["currency_code"],
                "total_amount": Decimal(str(row["total_amount"])),
                "tx_count": int(row["tx_count"] or 0),
            }
            for row in rows
        ]

    def get_tag_breakdown_grouped(
        self,
        user_id: UUID,
        start_date: date,
        end_date: date,
        *,
        kind: str = "expense",
    ) -> list[dict[str, Any]]:
        stmt = (
            select(
                Tag.id.label("tag_id"),
                Tag.name.label("tag_name"),
                Tag.color.label("tag_color"),
                Account.currency_code.label("currency_code"),
                func.coalesce(func.sum(Transaction.amount), 0).label("total_amount"),
                func.count(Transaction.id).label("tx_count"),
            )
            .join(TransactionTag, Transaction.id == TransactionTag.transaction_id)
            .join(Tag, TransactionTag.tag_id == Tag.id)
            .join(Account, Transaction.account_id == Account.id)
            .where(
                Transaction.user_id == user_id,
                Transaction.kind == kind,
                Transaction.transaction_date >= start_date,
                Transaction.transaction_date <= end_date,
                Transaction.source.notin_(NON_CASHFLOW_SOURCES),
            )
            .group_by(Tag.id, Tag.name, Tag.color, Account.currency_code)
        )
        rows = self.db.execute(stmt).mappings().all()
        return [
            {
                "tag_id": int(row["tag_id"]),
                "tag_name": row["tag_name"],
                "tag_color": row["tag_color"],
                "currency_code": row["currency_code"],
                "total_amount": Decimal(str(row["total_amount"])),
                "tx_count": int(row["tx_count"] or 0),
            }
            for row in rows
        ]

    def get_merchant_breakdown_grouped(
        self,
        user_id: UUID,
        start_date: date,
        end_date: date,
        *,
        kind: str = "expense",
    ) -> list[dict[str, Any]]:
        trimmed_merchant = func.trim(Transaction.merchant)
        stmt = (
            select(
                trimmed_merchant.label("merchant"),
                Account.currency_code.label("currency_code"),
                func.coalesce(func.sum(Transaction.amount), 0).label("total_amount"),
                func.count(Transaction.id).label("tx_count"),
            )
            .join(Account, Transaction.account_id == Account.id)
            .where(
                Transaction.user_id == user_id,
                Transaction.kind == kind,
                Transaction.transaction_date >= start_date,
                Transaction.transaction_date <= end_date,
                Transaction.source.notin_(NON_CASHFLOW_SOURCES),
                Transaction.merchant.is_not(None),
                trimmed_merchant != "",
            )
            .group_by(trimmed_merchant, Account.currency_code)
        )
        rows = self.db.execute(stmt).mappings().all()
        return [
            {
                "merchant": str(row["merchant"]),
                "currency_code": row["currency_code"],
                "total_amount": Decimal(str(row["total_amount"])),
                "tx_count": int(row["tx_count"] or 0),
            }
            for row in rows
        ]

    def get_monthly_cashflow_grouped(
        self,
        user_id: UUID,
        start_date: date,
        end_date: date,
    ) -> list[dict[str, Any]]:
        year_col = extract("year", Transaction.transaction_date).label("tx_year")
        month_col = extract("month", Transaction.transaction_date).label("tx_month")
        stmt = (
            select(
                year_col,
                month_col,
                Account.currency_code.label("currency_code"),
                Transaction.kind.label("kind"),
                func.coalesce(func.sum(Transaction.amount), 0).label("total_amount"),
                func.count(Transaction.id).label("tx_count"),
            )
            .join(Account, Transaction.account_id == Account.id)
            .where(
                Transaction.user_id == user_id,
                Transaction.transaction_date >= start_date,
                Transaction.transaction_date <= end_date,
                Transaction.source.notin_(NON_CASHFLOW_SOURCES),
            )
            .group_by(year_col, month_col, Account.currency_code, Transaction.kind)
            .order_by(year_col.asc(), month_col.asc())
        )
        rows = self.db.execute(stmt).mappings().all()
        return [
            {
                "year": int(row["tx_year"]),
                "month": int(row["tx_month"]),
                "currency_code": row["currency_code"],
                "kind": row["kind"],
                "total_amount": Decimal(str(row["total_amount"])),
                "tx_count": int(row["tx_count"] or 0),
            }
            for row in rows
        ]

    def get_balance_snapshots_until(
        self,
        user_id: UUID,
        end_date: date,
    ) -> list[dict[str, Any]]:
        stmt = (
            select(
                AccountBalanceHistory.account_id.label("account_id"),
                Account.currency_code.label("currency_code"),
                AccountBalanceHistory.snapshot_date.label("snapshot_date"),
                AccountBalanceHistory.balance.label("balance"),
            )
            .join(Account, AccountBalanceHistory.account_id == Account.id)
            .where(
                Account.user_id == user_id,
                AccountBalanceHistory.snapshot_date <= end_date,
            )
            .order_by(
                AccountBalanceHistory.account_id.asc(),
                AccountBalanceHistory.snapshot_date.asc(),
            )
        )
        rows = self.db.execute(stmt).mappings().all()
        return [
            {
                "account_id": row["account_id"],
                "currency_code": row["currency_code"],
                "snapshot_date": row["snapshot_date"],
                "balance": Decimal(str(row["balance"])),
            }
            for row in rows
        ]

    def get_pending_import_stats(
        self,
        user_id: UUID,
        now: datetime | None = None,
    ) -> tuple[int, int]:
        check_now = now or datetime.now(timezone.utc)
        stmt = select(
            func.count(ImportBatch.id).label("batch_count"),
            func.coalesce(func.sum(ImportBatch.valid_rows), 0).label("valid_rows"),
        ).where(
            ImportBatch.user_id == user_id,
            ImportBatch.status == "staged",
            ImportBatch.expires_at > check_now,
        )
        row = self.db.execute(stmt).mappings().first()
        if not row:
            return 0, 0
        return int(row["batch_count"] or 0), int(row["valid_rows"] or 0)

    def get_recent_transactions_with_meta(
        self,
        user_id: UUID,
        limit: int = 5,
    ) -> list[dict[str, Any]]:
        stmt = (
            select(
                Transaction.id.label("id"),
                Transaction.kind.label("kind"),
                Transaction.transaction_date.label("transaction_date"),
                Transaction.created_at.label("created_at"),
                Transaction.amount.label("amount"),
                Transaction.account_id.label("account_id"),
                Account.name.label("account_name"),
                Account.currency_code.label("currency_code"),
                Transaction.category_id.label("category_id"),
                TransactionCategory.name.label("category_name"),
                Transaction.merchant.label("merchant"),
                Transaction.description.label("description"),
                Transaction.source.label("source"),
            )
            .join(Account, Transaction.account_id == Account.id)
            .outerjoin(
                TransactionCategory,
                Transaction.category_id == TransactionCategory.id,
            )
            .where(Transaction.user_id == user_id)
            .order_by(Transaction.transaction_date.desc(), Transaction.created_at.desc())
            .limit(limit)
        )
        return [dict(row) for row in self.db.execute(stmt).mappings().all()]

    def get_recent_transfers_with_meta(
        self,
        user_id: UUID,
        limit: int = 5,
    ) -> list[dict[str, Any]]:
        from_acc = aliased(Account)
        to_acc = aliased(Account)
        stmt = (
            select(
                Transfer.id.label("id"),
                Transfer.transaction_date.label("transaction_date"),
                Transfer.created_at.label("created_at"),
                Transfer.amount.label("amount"),
                Transfer.to_amount.label("to_amount"),
                Transfer.from_account_id.label("from_account_id"),
                from_acc.name.label("from_account_name"),
                from_acc.currency_code.label("currency_code"),
                Transfer.to_account_id.label("to_account_id"),
                to_acc.name.label("to_account_name"),
                to_acc.currency_code.label("to_currency_code"),
                Transfer.purpose.label("purpose"),
                Transfer.description.label("description"),
            )
            .join(from_acc, Transfer.from_account_id == from_acc.id)
            .join(to_acc, Transfer.to_account_id == to_acc.id)
            .where(Transfer.user_id == user_id)
            .order_by(Transfer.transaction_date.desc(), Transfer.created_at.desc())
            .limit(limit)
        )
        return [dict(row) for row in self.db.execute(stmt).mappings().all()]
