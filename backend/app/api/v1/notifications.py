from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Body, Query, Response, status

from app.api.deps import CurrentUser, NotificationServiceDep
from app.schemas.notification import (
    NotificationClearReadResponse,
    NotificationListResponse,
    NotificationMarkReadRequest,
    NotificationMarkReadResponse,
    NotificationRead,
    NotificationStatus,
    NotificationUnreadCountResponse,
)


router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=NotificationListResponse)
def list_notifications(
    user: CurrentUser,
    notification_service: NotificationServiceDep,
    status_filter: Annotated[NotificationStatus | None, Query(alias="status")] = None,
    kind: Annotated[str | None, Query(min_length=1, max_length=50)] = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
) -> NotificationListResponse:
    return notification_service.list_notifications(
        user,
        status=status_filter,
        kind=kind,
        offset=offset,
        limit=limit,
    )


@router.get("/unread-count", response_model=NotificationUnreadCountResponse)
def get_unread_notification_count(
    user: CurrentUser,
    notification_service: NotificationServiceDep,
) -> NotificationUnreadCountResponse:
    count = notification_service.get_unread_count(user)
    return NotificationUnreadCountResponse(unread_count=count)


@router.patch("/{notification_id}/read", response_model=NotificationRead)
def mark_notification_as_read(
    notification_id: UUID,
    user: CurrentUser,
    notification_service: NotificationServiceDep,
) -> NotificationRead:
    return notification_service.mark_as_read(user.id, notification_id)


@router.post("/read-all", response_model=NotificationMarkReadResponse)
def mark_notifications_as_read(
    user: CurrentUser,
    notification_service: NotificationServiceDep,
    data: Annotated[NotificationMarkReadRequest | None, Body()] = None,
) -> NotificationMarkReadResponse:
    return notification_service.mark_batch_as_read(user.id, data)


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_notification(
    notification_id: UUID,
    user: CurrentUser,
    notification_service: NotificationServiceDep,
) -> Response:
    notification_service.delete_notification(user.id, notification_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("", response_model=NotificationClearReadResponse)
def clear_read_notifications(
    user: CurrentUser,
    notification_service: NotificationServiceDep,
) -> NotificationClearReadResponse:
    return notification_service.clear_read_notifications(user.id)
