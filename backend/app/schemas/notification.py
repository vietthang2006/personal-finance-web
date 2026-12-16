from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, computed_field


NotificationStatus = Literal["unread", "read"]
NotificationSeverity = Literal["info", "success", "warning", "danger"]

NOTIFICATION_SEVERITY_MAP: dict[str, NotificationSeverity] = {
    "budget_warning": "warning",
    "budget_exceeded": "danger",
    "goal_achieved": "success",
    "credit_card_due_soon": "warning",
    "import_confirmed": "success",
    "recurring_insufficient_funds": "danger",
    "security_password_changed": "info",
}

NOTIFICATION_ACTION_URL_MAP: dict[str, str] = {
    "budget_warning": "/budgets",
    "budget_exceeded": "/budgets",
    "goal_achieved": "/goals",
    "credit_card_due_soon": "/transactions?tab=transfers",
    "import_confirmed": "/transactions",
    "recurring_insufficient_funds": "/accounts",
    "security_password_changed": "/profile",
}


class NotificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: UUID
    kind: str
    title: str
    body: str
    status: NotificationStatus
    metadata: dict[str, Any] | None = Field(
        default=None,
        validation_alias=AliasChoices("meta", "metadata"),
    )
    created_at: datetime
    read_at: datetime | None = None

    @computed_field
    @property
    def severity(self) -> NotificationSeverity:
        if self.kind == "credit_card_due_soon" and isinstance(self.metadata, dict):
            days_left = self.metadata.get("days_until_due")
            if isinstance(days_left, int) and days_left <= 1:
                return "danger"
        return NOTIFICATION_SEVERITY_MAP.get(self.kind, "info")

    @computed_field
    @property
    def action_url(self) -> str | None:
        return NOTIFICATION_ACTION_URL_MAP.get(self.kind)


class NotificationListResponse(BaseModel):
    items: list[NotificationRead] = Field(default_factory=list)
    total: int
    unread_count: int
    offset: int
    limit: int
    has_more: bool


class NotificationUnreadCountResponse(BaseModel):
    unread_count: int


class NotificationMarkReadRequest(BaseModel):
    notification_ids: list[UUID] | None = Field(default=None, max_length=200)
    kind: str | None = Field(default=None, min_length=1, max_length=50)


class NotificationMarkReadResponse(BaseModel):
    updated_count: int
    unread_count: int


class NotificationClearReadResponse(BaseModel):
    deleted_count: int
