from uuid import UUID

from fastapi import APIRouter, Query, Request, Response, status

from app.api.deps import AdminUser, CurrentUser, InvestmentServiceDep, SimulationServiceDep
from app.core.rate_limit import enforce_rate_limit, extract_client_ip
from app.schemas.investment import (
    AssetClass,
    AssetType,
    HoldingCreate,
    HoldingDetailRead,
    HoldingHistoryResponse,
    HoldingRead,
    HoldingStatus,
    HoldingUpdate,
    MarketCatalogAdminUpdate,
    MarketCatalogRead,
    MarketHistoryResponse,
    MarketSyncResult,
    PortfolioHistoryResponse,
    PortfolioSummaryResponse,
    SimulationRequest,
    SimulationResponse,
    TradeCreate,
    TradeResponse,
)
from app.services.market_sync_service import sync_vn_market_prices

router = APIRouter(prefix="/investments", tags=["Investments & Simulation"])


@router.get("/market/catalog", response_model=list[MarketCatalogRead])
def list_market_catalog(
    user: CurrentUser,
    service: InvestmentServiceDep,
    asset_class: AssetClass | None = Query(default=None),
) -> list[MarketCatalogRead]:
    _ = user
    return service.list_market_catalog(asset_class=asset_class)


@router.get("/market/{symbol}/history", response_model=MarketHistoryResponse)
def get_market_history(
    symbol: str,
    user: CurrentUser,
    service: InvestmentServiceDep,
    months: int = Query(default=24, ge=1, le=60),
    days: int | None = Query(default=None, ge=7, le=730),
) -> MarketHistoryResponse:
    _ = user
    return service.get_market_history(symbol, months=months, days=days)


@router.post("/market/sync", response_model=MarketSyncResult)
def sync_market_prices(
    user: CurrentUser,
    request: Request,
    force: bool = Query(default=False),
) -> MarketSyncResult:
    ip = extract_client_ip(request) or "unknown"
    enforce_rate_limit(f"market_sync:user:{user.id}", max_requests=3, window_seconds=300)
    enforce_rate_limit(f"market_sync:ip:{ip}", max_requests=10, window_seconds=300)
    result = sync_vn_market_prices(force=force)
    return MarketSyncResult(**result)


@router.patch("/market/catalog/{symbol}", response_model=MarketCatalogRead)
def admin_update_market_catalog(
    symbol: str,
    payload: MarketCatalogAdminUpdate,
    admin: AdminUser,
    service: InvestmentServiceDep,
) -> MarketCatalogRead:
    _ = admin
    return service.update_market_catalog_item(symbol, payload)


@router.get("/summary", response_model=PortfolioSummaryResponse)
def get_portfolio_summary(
    user: CurrentUser,
    service: InvestmentServiceDep,
) -> PortfolioSummaryResponse:
    return service.get_summary(user)


@router.get("/history", response_model=PortfolioHistoryResponse)
def get_portfolio_history(
    user: CurrentUser,
    service: InvestmentServiceDep,
    months: int = Query(default=12, ge=1, le=36),
    days: int | None = Query(default=None, ge=7, le=730),
) -> PortfolioHistoryResponse:
    return service.get_portfolio_history(user, months=months, days=days)


@router.get("/holdings", response_model=list[HoldingRead])
def list_holdings(
    user: CurrentUser,
    service: InvestmentServiceDep,
    asset_type: AssetType | None = Query(default=None),
    status_filter: HoldingStatus | None = Query(default=None, alias="status"),
) -> list[HoldingRead]:
    return service.list_holdings(user, asset_type=asset_type, status=status_filter)


@router.post("/holdings", response_model=HoldingRead, status_code=status.HTTP_201_CREATED)
def create_holding(
    payload: HoldingCreate,
    user: CurrentUser,
    service: InvestmentServiceDep,
) -> HoldingRead:
    return service.create_holding(user, payload)


@router.get("/holdings/{holding_id}", response_model=HoldingDetailRead)
def get_holding(
    holding_id: UUID,
    user: CurrentUser,
    service: InvestmentServiceDep,
) -> HoldingDetailRead:
    return service.get_holding_detail(user, holding_id)


@router.get("/holdings/{holding_id}/history", response_model=HoldingHistoryResponse)
def get_holding_history(
    holding_id: UUID,
    user: CurrentUser,
    service: InvestmentServiceDep,
    months: int = Query(default=12, ge=1, le=36),
    days: int | None = Query(default=None, ge=7, le=730),
    since_purchase: bool = Query(default=False),
) -> HoldingHistoryResponse:
    return service.get_holding_history(
        user, holding_id, months=months, days=days, since_purchase=since_purchase
    )


@router.patch("/holdings/{holding_id}", response_model=HoldingRead)
def update_holding(
    holding_id: UUID,
    payload: HoldingUpdate,
    user: CurrentUser,
    service: InvestmentServiceDep,
) -> HoldingRead:
    return service.update_holding(user, holding_id, payload)


@router.delete("/holdings/{holding_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_holding(
    holding_id: UUID,
    user: CurrentUser,
    service: InvestmentServiceDep,
) -> Response:
    service.delete_holding(user, holding_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/holdings/{holding_id}/trades",
    response_model=TradeResponse,
    status_code=status.HTTP_201_CREATED,
)
def record_trade(
    holding_id: UUID,
    payload: TradeCreate,
    user: CurrentUser,
    service: InvestmentServiceDep,
) -> TradeResponse:
    return service.record_trade(user, holding_id, payload)


@router.post("/simulate", response_model=SimulationResponse)
def simulate_investment_strategy(
    payload: SimulationRequest,
    user: CurrentUser,
    sim_service: SimulationServiceDep,
) -> SimulationResponse:
    return sim_service.simulate(user, payload)
