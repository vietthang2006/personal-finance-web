from datetime import date
from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, DashboardServiceDep
from app.schemas.dashboard import (
    BreakdownKind,
    DashboardBreakdownResponse,
    DashboardOverviewResponse,
    DashboardTrendsResponse,
)


router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/overview", response_model=DashboardOverviewResponse)
def get_dashboard_overview(
    user: CurrentUser,
    dashboard_service: DashboardServiceDep,
    month: Annotated[
        str | None,
        Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$", description="Tháng cần xem (YYYY-MM)"),
    ] = None,
    recent_limit: Annotated[int, Query(ge=1, le=20)] = 5,
) -> DashboardOverviewResponse:
    return dashboard_service.get_overview(
        user,
        month=month,
        recent_limit=recent_limit,
    )


@router.get("/trends", response_model=DashboardTrendsResponse)
def get_dashboard_trends(
    user: CurrentUser,
    dashboard_service: DashboardServiceDep,
    months: Annotated[int, Query(ge=2, le=24)] = 6,
) -> DashboardTrendsResponse:
    return dashboard_service.get_trends(user, months=months)


@router.get("/breakdown", response_model=DashboardBreakdownResponse)
def get_dashboard_breakdown(
    user: CurrentUser,
    dashboard_service: DashboardServiceDep,
    from_date: Annotated[date, Query(description="Từ ngày (YYYY-MM-DD)")],
    to_date: Annotated[date, Query(description="Đến ngày (YYYY-MM-DD)")],
    kind: BreakdownKind = "expense",
) -> DashboardBreakdownResponse:
    return dashboard_service.get_breakdown(
        user,
        from_date=from_date,
        to_date=to_date,
        kind=kind,
    )
