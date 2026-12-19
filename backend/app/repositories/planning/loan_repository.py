from decimal import Decimal
from uuid import UUID

from sqlalchemy import case, select
from sqlalchemy.orm import Session

from app.models.loan import CreditCardStatement, Loan, LoanPayment
from app.repositories.base import BaseRepository


class LoanRepository(BaseRepository[Loan]):
    def __init__(self, db: Session) -> None:
        super().__init__(db)

    def create(self, loan: Loan) -> Loan:
        self.db.add(loan)
        self.db.flush()
        return loan

    def get_by_id(
        self, loan_id: UUID, user_id: UUID, for_update: bool = False
    ) -> Loan | None:
        stmt = select(Loan).where(Loan.id == loan_id, Loan.user_id == user_id)
        if for_update:
            stmt = stmt.with_for_update()
        return self.db.scalar(stmt)

    def get_for_update(self, loan_id: UUID, user_id: UUID) -> Loan | None:
        return self.get_by_id(loan_id, user_id, for_update=True)

    def list_by_user(
        self,
        user_id: UUID,
        *,
        direction: str | None = None,
        status: str | None = None,
        offset: int = 0,
        limit: int | None = None,
    ) -> list[Loan]:
        stmt = select(Loan).where(Loan.user_id == user_id)
        if direction is not None:
            stmt = stmt.where(Loan.direction == direction)
        if status is not None:
            stmt = stmt.where(Loan.status == status)
        stmt = stmt.order_by(
            case((Loan.status == "active", 0), else_=1).asc(),
            Loan.due_date.asc().nulls_last(),
            Loan.created_at.desc(),
        )
        if offset:
            stmt = stmt.offset(offset)
        if limit is not None:
            stmt = stmt.limit(limit)
        return list(self.db.scalars(stmt).all())

    def list_active_by_user(self, user_id: UUID) -> list[Loan]:
        return self.list_by_user(user_id, status="active")

    def update(self, loan: Loan) -> Loan:
        self.db.flush()
        return loan

    def delete(self, loan: Loan) -> None:
        self.db.delete(loan)
        self.db.flush()

    def add_payment(self, payment: LoanPayment) -> LoanPayment:
        self.db.add(payment)
        self.db.flush()
        return payment

    def list_payments(self, loan_id: UUID) -> list[LoanPayment]:
        stmt = (
            select(LoanPayment)
            .where(LoanPayment.loan_id == loan_id)
            .order_by(LoanPayment.paid_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def count_payments(self, loan_id: UUID) -> int:
        from sqlalchemy import func

        stmt = select(func.count(LoanPayment.id)).where(LoanPayment.loan_id == loan_id)
        return int(self.db.scalar(stmt) or 0)

    def sum_paid_totals(self, loan_id: UUID) -> tuple[Decimal, Decimal]:
        from sqlalchemy import func

        stmt = select(
            func.coalesce(func.sum(LoanPayment.principal_amount), 0),
            func.coalesce(func.sum(LoanPayment.interest_amount), 0),
        ).where(LoanPayment.loan_id == loan_id)
        row = self.db.execute(stmt).one()
        return Decimal(str(row[0])), Decimal(str(row[1]))

    # Credit card statements
    def create_statement(self, stmt_obj: CreditCardStatement) -> CreditCardStatement:
        self.db.add(stmt_obj)
        self.db.flush()
        return stmt_obj

    def get_statement_by_id(
        self, statement_id: UUID, user_id: UUID, for_update: bool = False
    ) -> CreditCardStatement | None:
        stmt = select(CreditCardStatement).where(
            CreditCardStatement.id == statement_id,
            CreditCardStatement.user_id == user_id,
        )
        if for_update:
            stmt = stmt.with_for_update()
        return self.db.scalar(stmt)

    def list_statements(
        self, user_id: UUID, account_id: UUID | None = None
    ) -> list[CreditCardStatement]:
        stmt = select(CreditCardStatement).where(CreditCardStatement.user_id == user_id)
        if account_id is not None:
            stmt = stmt.where(CreditCardStatement.account_id == account_id)
        stmt = stmt.order_by(
            case((CreditCardStatement.paid_at.is_(None), 0), else_=1).asc(),
            CreditCardStatement.due_date.asc(),
        )
        return list(self.db.scalars(stmt).all())
