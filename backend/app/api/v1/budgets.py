from uuid import UUID

from fastapi import APIRouter, Query, status

from app.api.deps import BudgetServiceDep, CurrentUser
from app.schemas.budget import (
    BudgetCreate,
    BudgetDetailRead,
    BudgetFullDetailRead,
    BudgetUpdate,
)

router = APIRouter(prefix="/budgets", tags=["budgets"])


@router.post("", response_model=BudgetDetailRead, status_code=status.HTTP_201_CREATED)
def create_budget(
    payload: BudgetCreate,
    user: CurrentUser,
    service: BudgetServiceDep,
) -> BudgetDetailRead:
    budget = service.create_budget(user.id, payload)
    return BudgetDetailRead.model_validate(budget)


@router.get("", response_model=list[BudgetDetailRead])
def list_budgets(
    user: CurrentUser,
    service: BudgetServiceDep,
    status_filter: str | None = Query(default=None, alias="status"),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
) -> list[BudgetDetailRead]:
    budgets = service.list_budgets(
        user_id=user.id,
        status_filter=status_filter,
        offset=offset,
        limit=limit,
    )
    return [BudgetDetailRead.model_validate(b) for b in budgets]


@router.get("/{budget_id}", response_model=BudgetFullDetailRead)
def get_budget(
    budget_id: UUID,
    user: CurrentUser,
    service: BudgetServiceDep,
) -> BudgetFullDetailRead:
    return service.get_budget_detail(user.id, budget_id)


@router.put("/{budget_id}", response_model=BudgetDetailRead)
def update_budget(
    budget_id: UUID,
    payload: BudgetUpdate,
    user: CurrentUser,
    service: BudgetServiceDep,
) -> BudgetDetailRead:
    budget = service.update_budget(user.id, budget_id, payload)
    return BudgetDetailRead.model_validate(budget)


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_budget(
    budget_id: UUID,
    user: CurrentUser,
    service: BudgetServiceDep,
) -> None:
    service.delete_budget(user.id, budget_id)
