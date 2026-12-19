import uuid
from datetime import date, datetime
from decimal import Decimal
from uuid import UUID as UUIDType

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Loan(Base):
    __tablename__ = "loans"
    __table_args__ = (
        ForeignKeyConstraint(
            ["account_id", "user_id"],
            ["accounts.id", "accounts.user_id"],
            ondelete="RESTRICT",
            name="fk_loans_account_owner",
        ),
        ForeignKeyConstraint(
            ["currency_code"],
            ["currencies.code"],
            ondelete="RESTRICT",
            name="fk_loans_currency_code",
        ),
        ForeignKeyConstraint(
            ["disbursement_tx_id"],
            ["transactions.id"],
            ondelete="SET NULL",
            name="fk_loans_disbursement_tx",
        ),
        CheckConstraint("principal > 0", name="ck_loans_positive_principal"),
        CheckConstraint("outstanding_balance >= 0", name="ck_loans_nonnegative_outstanding"),
        CheckConstraint("interest_rate >= 0", name="ck_loans_nonnegative_interest"),
        CheckConstraint("status IN ('active', 'paid', 'defaulted')", name="ck_loans_status"),
        CheckConstraint("direction IN ('borrowing', 'lending')", name="ck_loans_direction"),
        CheckConstraint(
            "counterparty_type IN ('person', 'bank', 'organization')",
            name="ck_loans_counterparty_type",
        ),
        CheckConstraint(
            "interest_type IN ('none', 'reducing_balance', 'flat')",
            name="ck_loans_interest_type",
        ),
        CheckConstraint("term_months IS NULL OR term_months > 0", name="ck_loans_positive_term"),
        Index("ix_loans_user_direction_status", "user_id", "direction", "status"),
    )

    id: Mapped[UUIDType] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[UUIDType] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    account_id: Mapped[UUIDType | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    disbursement_tx_id: Mapped[UUIDType | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    direction: Mapped[str] = mapped_column(String(12), nullable=False, server_default="borrowing")
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    counterparty_name: Mapped[str] = mapped_column(String(120), nullable=False)
    counterparty_type: Mapped[str] = mapped_column(String(20), nullable=False, server_default="person")
    lender: Mapped[str | None] = mapped_column(String(120), nullable=True)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, server_default="VND")
    principal: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    outstanding_balance: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    interest_rate: Mapped[Decimal] = mapped_column(Numeric(8, 4), nullable=False, server_default="0")
    interest_type: Mapped[str] = mapped_column(String(20), nullable=False, server_default="none")
    term_months: Mapped[int | None] = mapped_column(Integer, nullable=True)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(10), nullable=False, server_default="active")
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class LoanPayment(Base):
    __tablename__ = "loan_payments"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_loan_payments_positive_amount"),
        CheckConstraint(
            "principal_amount >= 0 AND interest_amount >= 0 AND (principal_amount + interest_amount) = amount",
            name="ck_loan_payments_split_amounts",
        ),
        ForeignKeyConstraint(
            ["settlement_account_id"],
            ["accounts.id"],
            ondelete="RESTRICT",
            name="fk_loan_payments_settlement_account",
        ),
        ForeignKeyConstraint(
            ["interest_tx_id"],
            ["transactions.id"],
            ondelete="SET NULL",
            name="fk_loan_payments_interest_tx",
        ),
    )

    id: Mapped[UUIDType] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    loan_id: Mapped[UUIDType] = mapped_column(
        UUID(as_uuid=True), ForeignKey("loans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    settlement_account_id: Mapped[UUIDType | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    transaction_id: Mapped[UUIDType | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("transactions.id", ondelete="RESTRICT"), unique=True, nullable=True
    )
    interest_tx_id: Mapped[UUIDType | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    principal_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, server_default="0")
    interest_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, server_default="0")
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    paid_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class CreditCardStatement(Base):
    __tablename__ = "credit_card_statements"
    __table_args__ = (
        ForeignKeyConstraint(
            ["account_id", "user_id"],
            ["accounts.id", "accounts.user_id"],
            ondelete="CASCADE",
            name="fk_credit_card_statements_account_owner",
        ),
        CheckConstraint("total_due >= 0 AND minimum_due >= 0", name="ck_credit_card_statements_amounts"),
        CheckConstraint("minimum_due <= total_due", name="ck_credit_card_statements_minimum"),
        CheckConstraint("period_start <= period_end", name="ck_credit_card_statements_period"),
        UniqueConstraint("account_id", "period_start", "period_end", name="uq_credit_card_statements_period"),
    )

    id: Mapped[UUIDType] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[UUIDType] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    account_id: Mapped[UUIDType] = mapped_column(UUID(as_uuid=True), nullable=False)
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    period_end: Mapped[date] = mapped_column(Date, nullable=False)
    total_due: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    minimum_due: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
