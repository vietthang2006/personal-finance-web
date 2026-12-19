from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator, model_validator

from app.schemas.category import CategoryCode, CategoryKind, CategoryRead, SubcategoryRead


UserStatus = Literal["active", "locked"]
RoleCode = Literal["user", "admin"]


class AdminOverviewUsers(BaseModel):
    total: int
    active: int
    locked: int
    admins: int
    new_last_7_days: int
    new_last_30_days: int


class AdminOverviewResources(BaseModel):
    accounts: int
    transactions: int
    budgets: int
    savings_goals: int
    import_batches: int


class AdminOverviewSecurity(BaseModel):
    failed_logins: int
    temp_lockouts: int


class AdminOverviewResponse(BaseModel):
    users: AdminOverviewUsers
    resources: AdminOverviewResources
    security_last_24h: AdminOverviewSecurity


class AdminUserItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    username: str
    full_name: str | None
    status: UserStatus
    default_currency: str
    timezone: str
    language: str
    has_password: bool = True
    roles: list[str] = Field(default_factory=list)
    last_login_at: datetime | None = None
    created_at: datetime
    updated_at: datetime

    @field_validator("roles", mode="before")
    @classmethod
    def roles_to_codes(cls, value: object) -> object:
        if isinstance(value, list):
            return sorted({str(getattr(role, "code", role)) for role in value})
        return value


class AdminUserListResponse(BaseModel):
    total: int
    offset: int
    limit: int
    items: list[AdminUserItem]


class AdminUserResourceSummary(BaseModel):
    active_sessions: int
    accounts: int
    transactions: int
    budgets: int
    savings_goals: int
    import_batches: int


class AdminUserDetailResponse(AdminUserItem):
    oauth_providers: list[str] = Field(default_factory=list)
    resources: AdminUserResourceSummary


class AdminUserStatusUpdate(BaseModel):
    status: UserStatus
    reason: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=255)] = None

    @field_validator("reason", mode="after")
    @classmethod
    def empty_reason_to_none(cls, value: str | None) -> str | None:
        return value or None


class AdminUserStatusUpdateResponse(BaseModel):
    user: AdminUserItem
    revoked_sessions: int = 0


class AdminUserRolesUpdate(BaseModel):
    roles: list[RoleCode] = Field(min_length=1)

    @field_validator("roles", mode="after")
    @classmethod
    def normalize_and_require_user_role(cls, value: list[RoleCode]) -> list[RoleCode]:
        unique = sorted(set(value))
        if "user" not in unique:
            raise ValueError("Role 'user' is required for all accounts")
        return unique  # type: ignore[return-value]


class AdminUserRolesUpdateResponse(BaseModel):
    user: AdminUserItem
    revoked_sessions: int = 0


class AdminUserUpdate(BaseModel):
    status: UserStatus | None = None
    reason: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=255)] = None
    roles: list[RoleCode] | None = Field(default=None, min_length=1)

    @field_validator("reason", mode="after")
    @classmethod
    def empty_reason_to_none(cls, value: str | None) -> str | None:
        return value or None

    @field_validator("roles", mode="after")
    @classmethod
    def normalize_and_require_user_role(cls, value: list[RoleCode] | None) -> list[RoleCode] | None:
        if value is None:
            return None
        unique = sorted(set(value))
        if "user" not in unique:
            raise ValueError("Role 'user' is required for all accounts")
        return unique  # type: ignore[return-value]

    @model_validator(mode="after")
    def require_status_or_roles(self) -> "AdminUserUpdate":
        if self.status is None and self.roles is None:
            raise ValueError("At least one of 'status' or 'roles' must be provided")
        return self


class AdminUserUpdateResponse(BaseModel):
    user: AdminUserItem
    revoked_sessions: int = 0


class AdminRevokeSessionsResponse(BaseModel):
    user_id: UUID
    revoked_sessions: int


class AdminSystemCategoryCreate(BaseModel):
    code: CategoryCode
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    kind: CategoryKind
    icon: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=50)] = None
    is_active: bool = True

    @field_validator("code", mode="before")
    @classmethod
    def normalize_code(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("icon", mode="after")
    @classmethod
    def empty_icon_to_none(cls, value: str | None) -> str | None:
        return value or None


class AdminSystemCategoryUpdate(BaseModel):
    name: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)] = None
    icon: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=50)] = None
    is_active: bool | None = None

    @field_validator("icon", mode="after")
    @classmethod
    def empty_icon_to_none(cls, value: str | None) -> str | None:
        return value or None

    @model_validator(mode="after")
    def require_update_field(self) -> "AdminSystemCategoryUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if "name" in self.model_fields_set and self.name is None:
            raise ValueError("name cannot be null")
        if "is_active" in self.model_fields_set and self.is_active is None:
            raise ValueError("is_active cannot be null")
        return self


class AdminSystemCategoryRead(CategoryRead):
    subcategories: list[SubcategoryRead] = Field(default_factory=list)


class AdminSystemSubcategoryCreate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    is_active: bool = True


class AdminSystemSubcategoryUpdate(BaseModel):
    name: Annotated[str | None, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)] = None
    is_active: bool | None = None

    @model_validator(mode="after")
    def require_update_field(self) -> "AdminSystemSubcategoryUpdate":
        if self.name is None and self.is_active is None:
            raise ValueError("At least one field must be provided")
        return self


class AdminAuditLogItem(BaseModel):
    id: int
    actor_id: UUID | None = None
    actor_email: str | None = None
    actor_username: str | None = None
    action: str
    entity_type: str
    entity_id: str | None = None
    changes: dict[str, object] | None = None
    ip_address: str | None = None
    created_at: datetime


class AdminAuditLogListResponse(BaseModel):
    total: int
    offset: int
    limit: int
    items: list[AdminAuditLogItem]
