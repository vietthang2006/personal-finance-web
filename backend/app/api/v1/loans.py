from uuid import UUID

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, LoanServiceDep
from app.schemas.loan import (
    CreditCardStatementCreate,
    CreditCardStatementPay,
    CreditCardStatementRead,
    LoanCreate,
    LoanDetailRead,
    LoanDirection,
    LoanPaymentCreate,
    LoanPaymentResponse,
    LoanRead,
    LoanScheduleResponse,
    LoanStatus,
    LoanSummaryResponse,
    LoanUpdate,
)

router = APIRouter(prefix="/loans", tags=["Loans & Lending"])


@router.get("/summary", response_model=LoanSummaryResponse)
def get_loan_summary(user: CurrentUser, service: LoanServiceDep) -> LoanSummaryResponse:
    return service.get_summary(user)


@router.get("/credit-card-statements", response_model=list[CreditCardStatementRead])
def list_credit_card_statements(
    user: CurrentUser,
    service: LoanServiceDep,
    account_id: UUID | None = Query(default=None),
) -> list[CreditCardStatementRead]:
    return service.list_statements(user, account_id=account_id)


@router.post(
    "/credit-card-statements",
    response_model=CreditCardStatementRead,
    status_code=status.HTTP_201_CREATED,
)
def create_credit_card_statement(
    payload: CreditCardStatementCreate,
    user: CurrentUser,
    service: LoanServiceDep,
) -> CreditCardStatementRead:
    return service.create_statement(user, payload)


@router.post(
    "/credit-card-statements/{statement_id}/pay",
    response_model=CreditCardStatementRead,
)
def pay_credit_card_statement(
    statement_id: UUID,
    payload: CreditCardStatementPay,
    user: CurrentUser,
    service: LoanServiceDep,
) -> CreditCardStatementRead:
    return service.pay_statement(user, statement_id, payload)


@router.get("", response_model=list[LoanRead])
def list_loans(
    user: CurrentUser,
    service: LoanServiceDep,
    direction: LoanDirection | None = Query(default=None),
    status_filter: LoanStatus | None = Query(default=None, alias="status"),
) -> list[LoanRead]:
    return service.list_loans(user, direction=direction, status=status_filter)


@router.post("", response_model=LoanRead, status_code=status.HTTP_201_CREATED)
def create_loan(
    payload: LoanCreate,
    user: CurrentUser,
    service: LoanServiceDep,
) -> LoanRead:
    return service.create_loan(user, payload)


@router.get("/{loan_id}", response_model=LoanDetailRead)
def get_loan(
    loan_id: UUID,
    user: CurrentUser,
    service: LoanServiceDep,
) -> LoanDetailRead:
    return service.get_loan_detail(user, loan_id)


@router.patch("/{loan_id}", response_model=LoanRead)
def update_loan(
    loan_id: UUID,
    payload: LoanUpdate,
    user: CurrentUser,
    service: LoanServiceDep,
) -> LoanRead:
    return service.update_loan(user, loan_id, payload)


@router.delete("/{loan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_loan(
    loan_id: UUID,
    user: CurrentUser,
    service: LoanServiceDep,
) -> Response:
    service.delete_loan(user, loan_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{loan_id}/schedule", response_model=LoanScheduleResponse)
def get_loan_schedule(
    loan_id: UUID,
    user: CurrentUser,
    service: LoanServiceDep,
) -> LoanScheduleResponse:
    return service.get_schedule(user, loan_id)


@router.post("/{loan_id}/payments", response_model=LoanPaymentResponse, status_code=status.HTTP_201_CREATED)
def record_loan_payment(
    loan_id: UUID,
    payload: LoanPaymentCreate,
    user: CurrentUser,
    service: LoanServiceDep,
) -> LoanPaymentResponse:
    return service.record_payment(user, loan_id, payload)


@router.post("/{loan_id}/mark-defaulted", response_model=LoanRead)
def mark_loan_defaulted(
    loan_id: UUID,
    user: CurrentUser,
    service: LoanServiceDep,
) -> LoanRead:
    return service.mark_defaulted(user, loan_id)
