from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.exc import IntegrityError

from app.api.deps import AdminServiceDep, AdminUser, DbSession, require_role
from app.core.rate_limit import extract_client_ip
from app.models.transaction import TransactionSubcategory
from app.schemas.admin import (
    AdminAuditLogListResponse,
    AdminOverviewResponse,
    AdminRevokeSessionsResponse,
    AdminSystemCategoryCreate,
    AdminSystemCategoryRead,
    AdminSystemCategoryUpdate,
    AdminSystemSubcategoryCreate,
    AdminSystemSubcategoryUpdate,
    AdminUserDetailResponse,
    AdminUserListResponse,
    AdminUserRolesUpdate,
    AdminUserRolesUpdateResponse,
    AdminUserStatusUpdate,
    AdminUserStatusUpdateResponse,
    RoleCode,
    UserStatus,
)
from app.schemas.category import CategoryKind, SubcategoryRead
from app.services.admin_service import (
    AdminConflictError,
    AdminNotFoundError,
    AdminValidationError,
)


router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_role("admin"))],
)


# ----------------------------------------------------------------------
# 1. System Overview
# ----------------------------------------------------------------------
@router.get("/overview", response_model=AdminOverviewResponse)
def get_admin_overview(
    admin_service: AdminServiceDep,
) -> AdminOverviewResponse:
    return admin_service.get_overview()


# ----------------------------------------------------------------------
# 2. User & Session Management
# ----------------------------------------------------------------------
@router.get("/users", response_model=AdminUserListResponse)
def list_users(
    admin_service: AdminServiceDep,
    q: Annotated[str | None, Query(max_length=100)] = None,
    status_filter: Annotated[UserStatus | None, Query(alias="status")] = None,
    role: RoleCode | None = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
) -> AdminUserListResponse:
    return admin_service.list_users(
        q=q,
        status=status_filter,
        role=role,
        offset=offset,
        limit=limit,
    )


@router.get("/users/{user_id}", response_model=AdminUserDetailResponse)
def get_user_detail(
    user_id: UUID,
    admin_service: AdminServiceDep,
) -> AdminUserDetailResponse:
    try:
        return admin_service.get_user_detail(user_id)
    except AdminNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.patch("/users/{user_id}/status", response_model=AdminUserStatusUpdateResponse)
def update_user_status(
    user_id: UUID,
    data: AdminUserStatusUpdate,
    request: Request,
    admin: AdminUser,
    admin_service: AdminServiceDep,
    db: DbSession,
) -> AdminUserStatusUpdateResponse:
    try:
        return admin_service.update_user_status(
            admin,
            user_id,
            data,
            ip_address=extract_client_ip(request),
        )
    except AdminNotFoundError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except AdminConflictError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except AdminValidationError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc


@router.put("/users/{user_id}/roles", response_model=AdminUserRolesUpdateResponse)
def update_user_roles(
    user_id: UUID,
    data: AdminUserRolesUpdate,
    request: Request,
    admin: AdminUser,
    admin_service: AdminServiceDep,
    db: DbSession,
) -> AdminUserRolesUpdateResponse:
    try:
        return admin_service.update_user_roles(
            admin,
            user_id,
            data,
            ip_address=extract_client_ip(request),
        )
    except AdminNotFoundError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except AdminConflictError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except AdminValidationError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc


@router.post("/users/{user_id}/revoke-sessions", response_model=AdminRevokeSessionsResponse)
def revoke_user_sessions(
    user_id: UUID,
    request: Request,
    admin: AdminUser,
    admin_service: AdminServiceDep,
    db: DbSession,
) -> AdminRevokeSessionsResponse:
    current_sid = getattr(admin, "_current_session_id", None)
    try:
        return admin_service.revoke_user_sessions(
            admin,
            user_id,
            current_session_id=current_sid,
            ip_address=extract_client_ip(request),
        )
    except AdminNotFoundError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


# ----------------------------------------------------------------------
# 3. System Categories & Subcategories (user_id IS NULL)
# ----------------------------------------------------------------------
@router.get("/categories", response_model=list[AdminSystemCategoryRead])
def list_system_categories(
    admin_service: AdminServiceDep,
    kind: CategoryKind | None = None,
    include_inactive: bool = Query(default=True),
) -> list[AdminSystemCategoryRead]:
    return admin_service.list_system_categories(
        kind=kind,
        include_inactive=include_inactive,
    )


@router.post(
    "/categories",
    response_model=AdminSystemCategoryRead,
    status_code=status.HTTP_201_CREATED,
)
def create_system_category(
    data: AdminSystemCategoryCreate,
    request: Request,
    admin: AdminUser,
    admin_service: AdminServiceDep,
    db: DbSession,
) -> AdminSystemCategoryRead:
    try:
        return admin_service.create_system_category(
            admin,
            data,
            ip_address=extract_client_ip(request),
        )
    except AdminConflictError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="System category code already exists for this kind",
        ) from exc


@router.patch("/categories/{category_id}", response_model=AdminSystemCategoryRead)
def update_system_category(
    category_id: int,
    data: AdminSystemCategoryUpdate,
    request: Request,
    admin: AdminUser,
    admin_service: AdminServiceDep,
    db: DbSession,
) -> AdminSystemCategoryRead:
    try:
        return admin_service.update_system_category(
            admin,
            category_id,
            data,
            ip_address=extract_client_ip(request),
        )
    except AdminNotFoundError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except AdminConflictError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="System category update conflicts with existing data",
        ) from exc


@router.post(
    "/categories/{category_id}/subcategories",
    response_model=SubcategoryRead,
    status_code=status.HTTP_201_CREATED,
)
def create_system_subcategory(
    category_id: int,
    data: AdminSystemSubcategoryCreate,
    request: Request,
    admin: AdminUser,
    admin_service: AdminServiceDep,
    db: DbSession,
) -> TransactionSubcategory:
    try:
        return admin_service.create_system_subcategory(
            admin,
            category_id,
            data,
            ip_address=extract_client_ip(request),
        )
    except AdminNotFoundError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except AdminConflictError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="System subcategory name already exists in this category",
        ) from exc


@router.patch(
    "/categories/{category_id}/subcategories/{subcategory_id}",
    response_model=SubcategoryRead,
)
def update_system_subcategory(
    category_id: int,
    subcategory_id: int,
    data: AdminSystemSubcategoryUpdate,
    request: Request,
    admin: AdminUser,
    admin_service: AdminServiceDep,
    db: DbSession,
) -> TransactionSubcategory:
    try:
        return admin_service.update_system_subcategory(
            admin,
            category_id,
            subcategory_id,
            data,
            ip_address=extract_client_ip(request),
        )
    except AdminNotFoundError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except AdminConflictError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="System subcategory update conflicts with existing data",
        ) from exc


# ----------------------------------------------------------------------
# 4. Audit Log Lookup
# ----------------------------------------------------------------------
@router.get("/audit-logs", response_model=AdminAuditLogListResponse)
def list_audit_logs(
    admin_service: AdminServiceDep,
    action: Annotated[str | None, Query(max_length=100)] = None,
    entity_type: Annotated[str | None, Query(max_length=100)] = None,
    actor_id: UUID | None = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    from_dt: datetime | None = None,
    to_dt: datetime | None = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> AdminAuditLogListResponse:
    try:
        return admin_service.list_audit_logs(
            action=action,
            entity_type=entity_type,
            actor_id=actor_id,
            q=q,
            from_dt=from_dt,
            to_dt=to_dt,
            offset=offset,
            limit=limit,
        )
    except AdminValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
