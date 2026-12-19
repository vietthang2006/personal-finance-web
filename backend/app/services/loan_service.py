from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID, uuid4

from dateutil.relativedelta import relativedelta
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.datetime_utils import get_user_today
from app.core.errors import AppError
from app.models.loan import CreditCardStatement, Loan, LoanPayment
from app.models.transaction import Transaction
from app.models.user import User
from app.repositories import (
    AccountRepository,
    AuditLogRepository,
    CategoryRepository,
    TransactionRepository,
)
from app.repositories.planning.loan_repository import LoanRepository
from app.schemas.loan import (
    CreditCardStatementCreate,
    CreditCardStatementPay,
    CreditCardStatementRead,
    LoanCreate,
    LoanDetailRead,
    LoanDueStatus,
    LoanPaymentCreate,
    LoanPaymentRead,
    LoanPaymentResponse,
    LoanRead,
    LoanScheduleItem,
    LoanScheduleResponse,
    LoanSummaryResponse,
    LoanUpdate,
)

MONEY_Q = Decimal("0.01")


def _q(val: Decimal) -> Decimal:
    return val.quantize(MONEY_Q, rounding=ROUND_HALF_UP)


def compute_due_status(
    status: str, due_date: date | None, today: date
) -> tuple[int | None, LoanDueStatus]:
    if status != "active":
        return None, "settled"
    if due_date is None:
        return None, "flexible"
    days = (due_date - today).days
    if days < 0:
        return days, "overdue"
    if days <= 7:
        return days, "due_soon"
    return days, "upcoming"


def build_amortization_schedule(loan: Loan) -> LoanScheduleResponse:
    principal = _q(loan.principal)
    annual_rate = loan.interest_rate or Decimal("0")
    monthly_rate = (annual_rate / Decimal("100")) / Decimal("12")

    items: list[LoanScheduleItem] = []
    total_interest = Decimal("0.00")

    if not loan.term_months or loan.term_months <= 0 or loan.interest_type == "none":
        interest = Decimal("0.00")
        if annual_rate > 0 and loan.due_date is not None:
            days = max(0, (loan.due_date - loan.start_date).days)
            interest = _q(principal * (annual_rate / Decimal("100")) * (Decimal(days) / Decimal("365")))
        total_interest = interest
        items.append(
            LoanScheduleItem(
                period=1,
                due_date=loan.due_date,
                opening_balance=principal,
                principal_payment=principal,
                interest_payment=interest,
                total_payment=_q(principal + interest),
                closing_balance=Decimal("0.00"),
            )
        )
    else:
        n = loan.term_months
        base_principal = (principal / Decimal(n)).quantize(MONEY_Q, rounding=ROUND_HALF_UP)
        remaining = principal
        for p in range(1, n + 1):
            p_principal = remaining if p == n else base_principal
            if loan.interest_type == "flat":
                p_interest = _q(principal * monthly_rate)
            else:
                # reducing_balance (equal principal, standard in Vietnamese banks)
                p_interest = _q(remaining * monthly_rate)
            closing = max(Decimal("0.00"), _q(remaining - p_principal))
            due_dt = loan.start_date + relativedelta(months=p)
            total_interest = _q(total_interest + p_interest)
            items.append(
                LoanScheduleItem(
                    period=p,
                    due_date=due_dt,
                    opening_balance=remaining,
                    principal_payment=p_principal,
                    interest_payment=p_interest,
                    total_payment=_q(p_principal + p_interest),
                    closing_balance=closing,
                )
            )
            remaining = closing

    return LoanScheduleResponse(
        loan_id=loan.id,
        interest_type=loan.interest_type,  # type: ignore[arg-type]
        interest_rate=annual_rate,
        term_months=loan.term_months,
        total_principal=principal,
        total_interest=total_interest,
        total_payable=_q(principal + total_interest),
        items=items,
    )


class LoanService:
    def __init__(
        self,
        db: Session,
        loan_repo: LoanRepository,
        account_repo: AccountRepository,
        category_repo: CategoryRepository,
        transaction_repo: TransactionRepository,
        audit_repo: AuditLogRepository | None = None,
    ) -> None:
        self.db = db
        self.loan_repo = loan_repo
        self.account_repo = account_repo
        self.category_repo = category_repo
        self.transaction_repo = transaction_repo
        self.audit_repo = audit_repo

    def _to_loan_read(
        self,
        loan: Loan,
        today: date,
        account_names: dict[UUID, str] | None = None,
    ) -> LoanRead:
        paid_principal, paid_interest = self.loan_repo.sum_paid_totals(loan.id)
        days_until_due, due_status = compute_due_status(loan.status, loan.due_date, today)
        settled_principal = max(Decimal("0.00"), loan.principal - loan.outstanding_balance)
        progress = (
            float((settled_principal * Decimal("100") / loan.principal).quantize(Decimal("0.1")))
            if loan.principal > 0
            else 0.0
        )
        acc_name = None
        if loan.account_id is not None:
            if account_names is not None and loan.account_id in account_names:
                acc_name = account_names[loan.account_id]
            else:
                acc = self.account_repo.get_by_id(loan.account_id, loan.user_id)
                acc_name = acc.name if acc is not None else None
        return LoanRead(
            id=loan.id,
            user_id=loan.user_id,
            account_id=loan.account_id,
            account_name=acc_name,
            disbursement_tx_id=loan.disbursement_tx_id,
            direction=loan.direction,  # type: ignore[arg-type]
            name=loan.name,
            counterparty_name=loan.counterparty_name,
            counterparty_type=loan.counterparty_type,  # type: ignore[arg-type]
            currency_code=loan.currency_code,
            principal=loan.principal,
            outstanding_balance=loan.outstanding_balance,
            paid_principal=paid_principal,
            paid_interest=paid_interest,
            progress_percent=min(100.0, progress),
            interest_rate=loan.interest_rate,
            interest_type=loan.interest_type,  # type: ignore[arg-type]
            term_months=loan.term_months,
            start_date=loan.start_date,
            due_date=loan.due_date,
            days_until_due=days_until_due,
            due_status=due_status,
            status=loan.status,  # type: ignore[arg-type]
            note=loan.note,
            created_at=loan.created_at,
            updated_at=loan.updated_at,
        )

    def _to_payment_read(
        self, payment: LoanPayment, user_id: UUID, account_names: dict[UUID, str]
    ) -> LoanPaymentRead:
        acc_name = None
        if payment.settlement_account_id is not None:
            acc_name = account_names.get(payment.settlement_account_id)
            if acc_name is None:
                acc = self.account_repo.get_by_id(payment.settlement_account_id, user_id)
                if acc is not None:
                    acc_name = acc.name
                    account_names[acc.id] = acc.name
        return LoanPaymentRead(
            id=payment.id,
            loan_id=payment.loan_id,
            settlement_account_id=payment.settlement_account_id,
            settlement_account_name=acc_name,
            transaction_id=payment.transaction_id,
            interest_tx_id=payment.interest_tx_id,
            amount=payment.amount,
            principal_amount=payment.principal_amount,
            interest_amount=payment.interest_amount,
            note=payment.note,
            paid_at=payment.paid_at,
        )

    def _get_account_name_map(self, user_id: UUID) -> dict[UUID, str]:
        accounts = self.account_repo.list_by_user(user_id, include_archived=True)
        return {a.id: a.name for a in accounts}

    def create_loan(self, user: User, data: LoanCreate) -> LoanRead:
        today = get_user_today(getattr(user, "timezone", None))
        now = datetime.now(timezone.utc)
        outstanding = (
            _q(data.outstanding_balance)
            if data.outstanding_balance is not None
            else _q(data.principal)
        )
        initial_status = "paid" if outstanding == Decimal("0.00") else "active"
        disbursement_tx_id: UUID | None = None
        linked_account_id: UUID | None = None
        currency_code = data.currency_code

        try:
            if data.account_id is not None:
                account = (
                    self.account_repo.get_for_update(data.account_id, user.id)
                    if data.disburse_via_account
                    else self.account_repo.get_by_id(data.account_id, user.id)
                )
                if account is None:
                    raise AppError(
                        code="ACCOUNT_NOT_FOUND",
                        status_code=404,
                        message="Account not found",
                    )
                if data.disburse_via_account and getattr(account, "is_archived", False):
                    raise AppError(
                        code="ACCOUNT_ARCHIVED",
                        status_code=422,
                        message="Cannot disburse through an archived account",
                    )
                linked_account_id = account.id
                currency_code = account.currency_code

                if data.disburse_via_account:
                    # Borrowing: wallet receives cash (+principal).
                    # Lending: wallet sends cash (-principal).
                    # Both are principal movements (source='loan_principal', category_id=None)
                    # so they do NOT inflate income/expense or Budget spending.
                    is_borrowing = data.direction == "borrowing"
                    delta = _q(data.principal) if is_borrowing else -_q(data.principal)
                    new_balance = self.account_repo.update_balance_atomic(
                        account.id, user.id, delta
                    )
                    if new_balance is None:
                        raise AppError(
                            code="INSUFFICIENT_FUNDS",
                            status_code=422,
                            message="Account has insufficient funds to disburse this loan",
                        )
                    tx = Transaction(
                        id=uuid4(),
                        user_id=user.id,
                        account_id=account.id,
                        kind="income" if is_borrowing else "expense",
                        category_id=None,
                        amount=_q(data.principal),
                        transaction_date=data.start_date,
                        description=(
                            f"Giải ngân khoản vay từ {data.counterparty_name}: {data.name}"
                            if is_borrowing
                            else f"Cho vay {data.counterparty_name}: {data.name}"
                        ),
                        source="loan_principal",
                        created_at=now,
                        updated_at=now,
                    )
                    self.transaction_repo.create_transaction(tx)
                    disbursement_tx_id = tx.id

            # Auto-calculate due_date from term_months if user didn't supply due_date explicitly
            computed_due_date = data.due_date
            if computed_due_date is None and data.term_months is not None:
                computed_due_date = data.start_date + relativedelta(months=data.term_months)

            loan = Loan(
                id=uuid4(),
                user_id=user.id,
                account_id=linked_account_id,
                disbursement_tx_id=disbursement_tx_id,
                direction=data.direction,
                name=data.name,
                counterparty_name=data.counterparty_name,
                counterparty_type=data.counterparty_type,
                lender=data.counterparty_name,
                currency_code=currency_code,
                principal=_q(data.principal),
                outstanding_balance=outstanding,
                interest_rate=data.interest_rate,
                interest_type=data.interest_type,
                term_months=data.term_months,
                start_date=data.start_date,
                due_date=computed_due_date,
                status=initial_status,
                note=data.note,
                created_at=now,
                updated_at=now,
            )
            self.loan_repo.create(loan)

            if self.audit_repo is not None:
                self.audit_repo.log(
                    action="CREATE_LOAN",
                    entity_type="loan",
                    actor_id=user.id,
                    entity_id=str(loan.id),
                    changes=data.model_dump(mode="json"),
                )
            self.db.commit()
        except AppError:
            self.db.rollback()
            raise
        except IntegrityError as exc:
            self.db.rollback()
            raise AppError(
                code="LOAN_INTEGRITY_ERROR",
                status_code=422,
                message="Could not create loan due to constraint violation",
            ) from exc

        self.db.refresh(loan)
        return self._to_loan_read(loan, today, self._get_account_name_map(user.id))

    def list_loans(
        self,
        user: User,
        *,
        direction: str | None = None,
        status: str | None = None,
    ) -> list[LoanRead]:
        today = get_user_today(getattr(user, "timezone", None))
        loans = self.loan_repo.list_by_user(user.id, direction=direction, status=status)
        acc_names = self._get_account_name_map(user.id)
        return [self._to_loan_read(loan, today, acc_names) for loan in loans]

    def get_summary(self, user: User) -> LoanSummaryResponse:
        today = get_user_today(getattr(user, "timezone", None))
        base_currency = (getattr(user, "default_currency", None) or "VND").upper()
        active_loans = self.loan_repo.list_active_by_user(user.id)
        acc_names = self._get_account_name_map(user.id)

        total_borrowing = Decimal("0.00")
        total_lending = Decimal("0.00")
        borrowing_count = 0
        lending_count = 0
        overdue_count = 0
        due_soon_count = 0
        upcoming: list[LoanRead] = []

        for loan in active_loans:
            read = self._to_loan_read(loan, today, acc_names)
            if loan.direction == "borrowing":
                total_borrowing += loan.outstanding_balance
                borrowing_count += 1
            else:
                total_lending += loan.outstanding_balance
                lending_count += 1

            if read.due_status == "overdue":
                overdue_count += 1
                upcoming.append(read)
            elif read.due_status == "due_soon":
                due_soon_count += 1
                upcoming.append(read)
            elif read.due_date is not None and len(upcoming) < 6:
                upcoming.append(read)

        upcoming.sort(key=lambda l: (l.due_date is None, l.due_date or date.max))
        return LoanSummaryResponse(
            currency=base_currency,
            total_borrowing_outstanding=_q(total_borrowing),
            total_lending_outstanding=_q(total_lending),
            net_loan_position=_q(total_lending - total_borrowing),
            active_borrowing_count=borrowing_count,
            active_lending_count=lending_count,
            overdue_count=overdue_count,
            due_soon_count=due_soon_count,
            upcoming_loans=upcoming[:6],
        )

    def get_loan_detail(self, user: User, loan_id: UUID) -> LoanDetailRead:
        today = get_user_today(getattr(user, "timezone", None))
        loan = self.loan_repo.get_by_id(loan_id, user.id)
        if loan is None:
            raise AppError(code="LOAN_NOT_FOUND", status_code=404, message="Loan not found")
        acc_names = self._get_account_name_map(user.id)
        base = self._to_loan_read(loan, today, acc_names)
        payments = self.loan_repo.list_payments(loan.id)
        payment_reads = [self._to_payment_read(p, user.id, acc_names) for p in payments]
        return LoanDetailRead(**base.model_dump(), payments=payment_reads)

    def update_loan(self, user: User, loan_id: UUID, data: LoanUpdate) -> LoanRead:
        today = get_user_today(getattr(user, "timezone", None))
        loan = self.loan_repo.get_by_id(loan_id, user.id)
        if loan is None:
            raise AppError(code="LOAN_NOT_FOUND", status_code=404, message="Loan not found")
        payload = data.model_dump(exclude_unset=True)
        for field, value in payload.items():
            setattr(loan, field, value)
        if "counterparty_name" in payload and payload["counterparty_name"] is not None:
            loan.lender = payload["counterparty_name"]
        if loan.due_date is not None and loan.due_date < loan.start_date:
            raise AppError(
                code="INVALID_DUE_DATE",
                status_code=422,
                message="due_date cannot be before start_date",
            )
        if loan.interest_rate == 0:
            loan.interest_type = "none"
        loan.updated_at = datetime.now(timezone.utc)
        self.loan_repo.update(loan)
        self.db.commit()
        self.db.refresh(loan)
        return self._to_loan_read(loan, today, self._get_account_name_map(user.id))

    def delete_loan(self, user: User, loan_id: UUID) -> None:
        try:
            loan = self.loan_repo.get_for_update(loan_id, user.id)
            if loan is None:
                raise AppError(code="LOAN_NOT_FOUND", status_code=404, message="Loan not found")
            if self.loan_repo.count_payments(loan.id) > 0:
                raise AppError(
                    code="LOAN_HAS_PAYMENTS",
                    status_code=409,
                    message="Cannot delete a loan that already has recorded payments",
                )

            # Reverse initial disbursement transaction & wallet balance if loan was disbursed via a wallet
            disbursement_tx = None
            if loan.disbursement_tx_id is not None:
                disbursement_tx = self.transaction_repo.get_by_id(
                    loan.disbursement_tx_id, user.id, for_update=True
                )
                if disbursement_tx is not None:
                    account = self.account_repo.get_for_update(disbursement_tx.account_id, user.id)
                    if account is not None:
                        # Borrowing disbursement added (+amount) -> reverse by (-amount)
                        # Lending disbursement subtracted (-amount) -> reverse by (+amount)
                        reverse_delta = (
                            -disbursement_tx.amount
                            if disbursement_tx.kind == "income"
                            else disbursement_tx.amount
                        )
                        new_bal = self.account_repo.update_balance_atomic(
                            account.id, user.id, reverse_delta
                        )
                        if new_bal is None:
                            raise AppError(
                                code="INSUFFICIENT_FUNDS",
                                status_code=422,
                                message="Cannot reverse disbursement because wallet balance is insufficient",
                            )
                loan.disbursement_tx_id = None
                self.loan_repo.update(loan)

            self.loan_repo.delete(loan)
            if disbursement_tx is not None:
                self.transaction_repo.delete_transaction(disbursement_tx)

            if self.audit_repo is not None:
                self.audit_repo.log(
                    action="DELETE_LOAN",
                    entity_type="loan",
                    actor_id=user.id,
                    entity_id=str(loan_id),
                    changes={"reversed_disbursement": disbursement_tx is not None},
                )
            self.db.commit()
        except AppError:
            self.db.rollback()
            raise

    def get_schedule(self, user: User, loan_id: UUID) -> LoanScheduleResponse:
        loan = self.loan_repo.get_by_id(loan_id, user.id)
        if loan is None:
            raise AppError(code="LOAN_NOT_FOUND", status_code=404, message="Loan not found")
        return build_amortization_schedule(loan)

    def mark_defaulted(self, user: User, loan_id: UUID) -> LoanRead:
        today = get_user_today(getattr(user, "timezone", None))
        loan = self.loan_repo.get_for_update(loan_id, user.id)
        if loan is None:
            raise AppError(code="LOAN_NOT_FOUND", status_code=404, message="Loan not found")
        if loan.status != "active":
            raise AppError(
                code="LOAN_NOT_ACTIVE",
                status_code=409,
                message="Only active loans can be marked as defaulted",
            )
        loan.status = "defaulted"
        loan.updated_at = datetime.now(timezone.utc)
        self.loan_repo.update(loan)
        if self.audit_repo is not None:
            self.audit_repo.log(
                action="MARK_LOAN_DEFAULTED",
                entity_type="loan",
                actor_id=user.id,
                entity_id=str(loan.id),
            )
        self.db.commit()
        self.db.refresh(loan)
        return self._to_loan_read(loan, today, self._get_account_name_map(user.id))

    def record_payment(
        self, user: User, loan_id: UUID, data: LoanPaymentCreate
    ) -> LoanPaymentResponse:
        today = get_user_today(getattr(user, "timezone", None))
        pay_date = data.payment_date or today
        now = datetime.now(timezone.utc)
        principal_amt = _q(data.principal_amount)
        interest_amt = _q(data.interest_amount)
        total_amt = _q(principal_amt + interest_amt)

        try:
            # Lock loan first, then account (consistent anti-deadlock order)
            loan = self.loan_repo.get_for_update(loan_id, user.id)
            if loan is None:
                raise AppError(code="LOAN_NOT_FOUND", status_code=404, message="Loan not found")
            if loan.status != "active":
                raise AppError(
                    code="LOAN_NOT_ACTIVE",
                    status_code=409,
                    message="Cannot record payment for a non-active loan",
                )
            if principal_amt > loan.outstanding_balance:
                raise AppError(
                    code="OVERPAYMENT",
                    status_code=422,
                    message="Principal payment exceeds remaining outstanding balance",
                )

            account = self.account_repo.get_for_update(data.settlement_account_id, user.id)
            if account is None:
                raise AppError(
                    code="ACCOUNT_NOT_FOUND",
                    status_code=404,
                    message="Settlement account not found",
                )
            if getattr(account, "is_archived", False):
                raise AppError(
                    code="ACCOUNT_ARCHIVED",
                    status_code=422,
                    message="Cannot settle payment using an archived account",
                )
            if account.currency_code != loan.currency_code:
                raise AppError(
                    code="CURRENCY_MISMATCH",
                    status_code=422,
                    message=f"Account currency ({account.currency_code}) does not match loan currency ({loan.currency_code})",
                )

            is_borrowing = loan.direction == "borrowing"
            delta = -total_amt if is_borrowing else total_amt
            new_balance = self.account_repo.update_balance_atomic(account.id, user.id, delta)
            if new_balance is None:
                raise AppError(
                    code="INSUFFICIENT_FUNDS",
                    status_code=422,
                    message="Settlement account has insufficient funds",
                )

            principal_tx_id: UUID | None = None
            if principal_amt > Decimal("0.00"):
                p_tx = Transaction(
                    id=uuid4(),
                    user_id=user.id,
                    account_id=account.id,
                    kind="expense" if is_borrowing else "income",
                    category_id=None,
                    amount=principal_amt,
                    transaction_date=pay_date,
                    description=(
                        f"Trả gốc khoản vay ({loan.counterparty_name}): {loan.name}"
                        if is_borrowing
                        else f"Thu gốc cho vay ({loan.counterparty_name}): {loan.name}"
                    ),
                    source="loan_principal",
                    created_at=now,
                    updated_at=now,
                )
                self.transaction_repo.create_transaction(p_tx)
                principal_tx_id = p_tx.id

            interest_tx_id: UUID | None = None
            if interest_amt > Decimal("0.00"):
                cat_code = "LOAN_INTEREST" if is_borrowing else "LOAN_INTEREST_INCOME"
                cat_kind = "expense" if is_borrowing else "income"
                cat = self.category_repo.get_system_by_code(cat_code, kind=cat_kind)
                i_tx = Transaction(
                    id=uuid4(),
                    user_id=user.id,
                    account_id=account.id,
                    kind=cat_kind,
                    category_id=cat.id if cat is not None else None,
                    amount=interest_amt,
                    transaction_date=pay_date,
                    description=(
                        f"Trả lãi vay ({loan.counterparty_name}): {loan.name}"
                        if is_borrowing
                        else f"Thu lãi cho vay ({loan.counterparty_name}): {loan.name}"
                    ),
                    source="loan_interest",
                    created_at=now,
                    updated_at=now,
                )
                self.transaction_repo.create_transaction(i_tx)
                interest_tx_id = i_tx.id

            payment = LoanPayment(
                id=uuid4(),
                loan_id=loan.id,
                settlement_account_id=account.id,
                transaction_id=principal_tx_id,
                interest_tx_id=interest_tx_id,
                amount=total_amt,
                principal_amount=principal_amt,
                interest_amount=interest_amt,
                note=data.note,
                paid_at=now,
            )
            self.loan_repo.add_payment(payment)

            loan.outstanding_balance = _q(loan.outstanding_balance - principal_amt)
            if loan.outstanding_balance == Decimal("0.00"):
                loan.status = "paid"
            loan.updated_at = now
            self.loan_repo.update(loan)

            if self.audit_repo is not None:
                self.audit_repo.log(
                    action="RECORD_LOAN_PAYMENT",
                    entity_type="loan",
                    actor_id=user.id,
                    entity_id=str(loan.id),
                    changes={
                        "principal_amount": str(principal_amt),
                        "interest_amount": str(interest_amt),
                        "settlement_account_id": str(account.id),
                    },
                )
            self.db.commit()
        except AppError:
            self.db.rollback()
            raise

        self.db.refresh(loan)
        acc_names = self._get_account_name_map(user.id)
        return LoanPaymentResponse(
            loan=self._to_loan_read(loan, today, acc_names),
            payment=self._to_payment_read(payment, user.id, acc_names),
            account_balance_after=new_balance,
        )

    # ------------------------------------------------------------------
    # Credit Card Statements
    # ------------------------------------------------------------------
    def _to_statement_read(
        self, stmt_obj: CreditCardStatement, today: date, acc_map: dict[UUID, tuple[str, str]]
    ) -> CreditCardStatementRead:
        name, curr = acc_map.get(stmt_obj.account_id, (None, "VND"))
        days = None if stmt_obj.paid_at is not None else (stmt_obj.due_date - today).days
        return CreditCardStatementRead(
            id=stmt_obj.id,
            account_id=stmt_obj.account_id,
            account_name=name,
            currency_code=curr,
            period_start=stmt_obj.period_start,
            period_end=stmt_obj.period_end,
            total_due=stmt_obj.total_due,
            minimum_due=stmt_obj.minimum_due,
            due_date=stmt_obj.due_date,
            paid_at=stmt_obj.paid_at,
            is_paid=stmt_obj.paid_at is not None,
            days_until_due=days,
            created_at=stmt_obj.created_at,
        )

    def list_statements(
        self, user: User, account_id: UUID | None = None
    ) -> list[CreditCardStatementRead]:
        today = get_user_today(getattr(user, "timezone", None))
        accounts = self.account_repo.list_by_user(user.id, include_archived=True)
        acc_map = {a.id: (a.name, a.currency_code) for a in accounts}
        rows = self.loan_repo.list_statements(user.id, account_id=account_id)
        return [self._to_statement_read(r, today, acc_map) for r in rows]

    def create_statement(
        self, user: User, data: CreditCardStatementCreate
    ) -> CreditCardStatementRead:
        today = get_user_today(getattr(user, "timezone", None))
        acc = self.account_repo.get_by_id(data.account_id, user.id)
        if acc is None:
            raise AppError(code="ACCOUNT_NOT_FOUND", status_code=404, message="Credit card account not found")
        if acc.kind != "credit_card":
            raise AppError(
                code="NOT_CREDIT_CARD",
                status_code=422,
                message="Statements can only be created for credit_card accounts",
            )
        stmt_obj = CreditCardStatement(
            id=uuid4(),
            user_id=user.id,
            account_id=acc.id,
            period_start=data.period_start,
            period_end=data.period_end,
            total_due=_q(data.total_due),
            minimum_due=_q(data.minimum_due),
            due_date=data.due_date,
        )
        try:
            self.loan_repo.create_statement(stmt_obj)
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            raise AppError(
                code="STATEMENT_EXISTS",
                status_code=409,
                message="A statement for this card and billing period already exists",
            ) from exc
        self.db.refresh(stmt_obj)
        return self._to_statement_read(stmt_obj, today, {acc.id: (acc.name, acc.currency_code)})

    def pay_statement(
        self, user: User, statement_id: UUID, data: CreditCardStatementPay
    ) -> CreditCardStatementRead:
        today = get_user_today(getattr(user, "timezone", None))
        now = datetime.now(timezone.utc)
        try:
            stmt_obj = self.loan_repo.get_statement_by_id(statement_id, user.id, for_update=True)
            if stmt_obj is None:
                raise AppError(code="STATEMENT_NOT_FOUND", status_code=404, message="Statement not found")
            if stmt_obj.paid_at is not None:
                raise AppError(code="STATEMENT_ALREADY_PAID", status_code=409, message="Statement is already paid")

            card = self.account_repo.get_for_update(stmt_obj.account_id, user.id)
            if card is None:
                raise AppError(code="ACCOUNT_NOT_FOUND", status_code=404, message="Credit card account not found")

            if data.from_account_id is not None:
                src = self.account_repo.get_for_update(data.from_account_id, user.id)
                if src is None:
                    raise AppError(code="ACCOUNT_NOT_FOUND", status_code=404, message="Source account not found")
                if src.currency_code != card.currency_code:
                    raise AppError(
                        code="CURRENCY_MISMATCH",
                        status_code=422,
                        message="Source account currency must match credit card currency",
                    )
                pay_amt = _q(data.amount) if data.amount is not None else _q(stmt_obj.total_due)
                if pay_amt > 0:
                    src_new = self.account_repo.update_balance_atomic(src.id, user.id, -pay_amt)
                    if src_new is None:
                        raise AppError(code="INSUFFICIENT_FUNDS", status_code=422, message="Insufficient funds in source account")
                    self.account_repo.update_balance_atomic(card.id, user.id, pay_amt)
                    self.transaction_repo.create_transaction(
                        Transaction(
                            id=uuid4(),
                            user_id=user.id,
                            account_id=src.id,
                            kind="expense",
                            category_id=None,
                            amount=pay_amt,
                            transaction_date=today,
                            description=f"Thanh toán sao kê thẻ {card.name}",
                            source="loan_principal",
                            created_at=now,
                            updated_at=now,
                        )
                    )
                    self.transaction_repo.create_transaction(
                        Transaction(
                            id=uuid4(),
                            user_id=user.id,
                            account_id=card.id,
                            kind="income",
                            category_id=None,
                            amount=pay_amt,
                            transaction_date=today,
                            description=f"Nhận thanh toán sao kê từ {src.name}",
                            source="loan_principal",
                            created_at=now,
                            updated_at=now,
                        )
                    )

            stmt_obj.paid_at = now
            self.db.flush()
            self.db.commit()
        except AppError:
            self.db.rollback()
            raise
        self.db.refresh(stmt_obj)
        return self._to_statement_read(stmt_obj, today, {card.id: (card.name, card.currency_code)})
