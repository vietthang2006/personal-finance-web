from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


LoanDirection = Literal["borrowing", "lending"]
CounterpartyType = Literal["person", "bank", "organization"]
InterestType = Literal["none", "reducing_balance", "flat"]
LoanStatus = Literal["active", "paid", "defaulted"]
LoanDueStatus = Literal["flexible", "upcoming", "due_soon", "overdue", "settled"]


class LoanCreate(BaseModel):
    direction: LoanDirection = "borrowing"
    name: str = Field(min_length=1, max_length=120)
    counterparty_name: str = Field(min_length=1, max_length=120)
    counterparty_type: CounterpartyType = "person"
    principal: Decimal = Field(gt=0, max_digits=18, decimal_places=2)
    outstanding_balance: Decimal | None = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    currency_code: str = Field(default="VND", min_length=3, max_length=3)
    disburse_via_account: bool = False
    account_id: UUID | None = None
    interest_rate: Decimal = Field(default=Decimal("0"), ge=0, le=1000, max_digits=8, decimal_places=4)
    interest_type: InterestType = "none"
    term_months: int | None = Field(default=None, ge=1, le=600)
    start_date: date
    due_date: date | None = None
    note: str | None = Field(default=None, max_length=1000)

    @field_validator("name", "counterparty_name")
    @classmethod
    def strip_required(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("Field cannot be empty")
        return s

    @field_validator("currency_code")
    @classmethod
    def upper_currency(cls, v: str) -> str:
        return v.strip().upper()

    @model_validator(mode="after")
    def validate_rules(self) -> "LoanCreate":
        if self.disburse_via_account and self.account_id is None:
            raise ValueError("account_id is required when disburse_via_account is true")
        if self.due_date is not None and self.due_date < self.start_date:
            raise ValueError("due_date cannot be before start_date")
        if self.outstanding_balance is not None and self.outstanding_balance > self.principal:
            raise ValueError("outstanding_balance cannot exceed principal")
        if self.interest_rate > 0 and self.interest_type == "none":
            self.interest_type = "reducing_balance"
        if self.interest_rate == 0:
            self.interest_type = "none"
        return self


class LoanUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    counterparty_name: str | None = Field(default=None, min_length=1, max_length=120)
    counterparty_type: CounterpartyType | None = None
    interest_rate: Decimal | None = Field(default=None, ge=0, le=1000, max_digits=8, decimal_places=4)
    interest_type: InterestType | None = None
    term_months: int | None = Field(default=None, ge=1, le=600)
    due_date: date | None = None
    note: str | None = Field(default=None, max_length=1000)

    @field_validator("name", "counterparty_name")
    @classmethod
    def strip_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        s = v.strip()
        if not s:
            raise ValueError("Field cannot be empty")
        return s


class LoanPaymentCreate(BaseModel):
    settlement_account_id: UUID
    principal_amount: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    interest_amount: Decimal = Field(default=Decimal("0"), ge=0, max_digits=18, decimal_places=2)
    payment_date: date | None = None
    note: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def validate_total(self) -> "LoanPaymentCreate":
        if (self.principal_amount + self.interest_amount) <= Decimal("0"):
            raise ValueError("Total payment amount (principal + interest) must be greater than 0")
        return self


class LoanPaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    loan_id: UUID
    settlement_account_id: UUID | None = None
    settlement_account_name: str | None = None
    transaction_id: UUID | None = None
    interest_tx_id: UUID | None = None
    amount: Decimal
    principal_amount: Decimal
    interest_amount: Decimal
    note: str | None = None
    paid_at: datetime


class LoanRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    account_id: UUID | None = None
    account_name: str | None = None
    disbursement_tx_id: UUID | None = None
    direction: LoanDirection
    name: str
    counterparty_name: str
    counterparty_type: CounterpartyType
    currency_code: str
    principal: Decimal
    outstanding_balance: Decimal
    paid_principal: Decimal = Decimal("0")
    paid_interest: Decimal = Decimal("0")
    progress_percent: float = 0.0
    interest_rate: Decimal
    interest_type: InterestType
    term_months: int | None = None
    start_date: date
    due_date: date | None = None
    days_until_due: int | None = None
    due_status: LoanDueStatus = "flexible"
    status: LoanStatus
    note: str | None = None
    created_at: datetime
    updated_at: datetime


class LoanDetailRead(LoanRead):
    payments: list[LoanPaymentRead] = Field(default_factory=list)


class LoanScheduleItem(BaseModel):
    period: int
    due_date: date | None = None
    opening_balance: Decimal
    principal_payment: Decimal
    interest_payment: Decimal
    total_payment: Decimal
    closing_balance: Decimal


class LoanScheduleResponse(BaseModel):
    loan_id: UUID
    interest_type: InterestType
    interest_rate: Decimal
    term_months: int | None = None
    total_principal: Decimal
    total_interest: Decimal
    total_payable: Decimal
    items: list[LoanScheduleItem]


class LoanSummaryResponse(BaseModel):
    currency: str
    total_borrowing_outstanding: Decimal
    total_lending_outstanding: Decimal
    net_loan_position: Decimal  # lending - borrowing
    active_borrowing_count: int
    active_lending_count: int
    overdue_count: int
    due_soon_count: int
    upcoming_loans: list[LoanRead]


class LoanPaymentResponse(BaseModel):
    loan: LoanRead
    payment: LoanPaymentRead
    account_balance_after: Decimal


# Credit Card Statements
class CreditCardStatementCreate(BaseModel):
    account_id: UUID
    period_start: date
    period_end: date
    total_due: Decimal = Field(ge=0, max_digits=18, decimal_places=2)
    minimum_due: Decimal = Field(ge=0, max_digits=18, decimal_places=2)
    due_date: date

    @model_validator(mode="after")
    def validate_dates_and_amounts(self) -> "CreditCardStatementCreate":
        if self.period_end < self.period_start:
            raise ValueError("period_end must be >= period_start")
        if self.minimum_due > self.total_due:
            raise ValueError("minimum_due cannot exceed total_due")
        return self


class CreditCardStatementPay(BaseModel):
    from_account_id: UUID | None = None
    amount: Decimal | None = Field(default=None, gt=0, max_digits=18, decimal_places=2)


class CreditCardStatementRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    account_id: UUID
    account_name: str | None = None
    currency_code: str = "VND"
    period_start: date
    period_end: date
    total_due: Decimal
    minimum_due: Decimal
    due_date: date
    paid_at: datetime | None = None
    is_paid: bool = False
    days_until_due: int | None = None
    created_at: datetime
