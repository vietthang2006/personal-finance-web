from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.core.security import validate_password_bytes, validate_password_strength


class UserCreate(BaseModel):
    email: EmailStr
    username: str = Field(min_length=3, max_length=50, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=72)
    full_name: str | None = Field(default=None, max_length=150)
    default_currency: str = Field(default="VND", min_length=3, max_length=3, pattern=r"^[A-Za-z]{3}$")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("username", mode="before")
    @classmethod
    def normalize_username(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("username")
    @classmethod
    def validate_username_has_alnum(cls, value: str) -> str:
        if not any(ch.isascii() and ch.isalnum() for ch in value):
            raise ValueError("Username must contain at least one letter or digit")
        return value

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, value: str) -> str:
        return validate_password_strength(value)

    @model_validator(mode="after")
    def check_password_not_containing_identity(self) -> "UserCreate":
        validate_password_strength(
            self.password,
            email=str(self.email),
            username=self.username,
        )
        return self

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None

    @field_validator("default_currency")
    @classmethod
    def normalize_currency(cls, value: str) -> str:
        return value.upper()


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    username: str
    full_name: str | None
    default_currency: str
    status: str
    timezone: str
    language: str
    has_password: bool = True
    roles: list[str] = Field(default_factory=list)

    @field_validator("roles", mode="before")
    @classmethod
    def roles_to_codes(cls, value: object) -> object:
        if isinstance(value, list):
            return [getattr(role, "code", role) for role in value]
        return value


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=1, max_length=4096)


class LoginRequest(BaseModel):
    email: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def normalize_email_or_username(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Email or username is required")
        return cleaned.lower() if "@" in cleaned else cleaned

    @field_validator("password")
    @classmethod
    def check_login_password_bytes(cls, value: str) -> str:
        return validate_password_bytes(value)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=1, max_length=512)
    new_password: str = Field(min_length=8, max_length=72)

    @field_validator("new_password")
    @classmethod
    def check_new_password_strength(cls, value: str) -> str:
        return validate_password_strength(value)


class MessageResponse(BaseModel):
    message: str


class GoogleLoginRequest(BaseModel):
    id_token: str = Field(min_length=10, max_length=4096)

    @field_validator("id_token")
    @classmethod
    def normalize_id_token(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 10:
            raise ValueError("Invalid Google ID token")
        return cleaned


class GoogleProviderInfo(BaseModel):
    enabled: bool
    client_id: str | None = None


class AuthProvidersResponse(BaseModel):
    google: GoogleProviderInfo


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=150)
    default_currency: str | None = Field(default=None, min_length=3, max_length=3, pattern=r"^[A-Za-z]{3}$")
    timezone: str | None = Field(default=None, max_length=50)
    language: str | None = Field(default=None, max_length=5)

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None

    @field_validator("default_currency")
    @classmethod
    def normalize_currency(cls, value: str | None) -> str | None:
        return value.upper() if value is not None else None


class PasswordChangeRequest(BaseModel):
    old_password: str = Field(min_length=1, max_length=72)
    new_password: str = Field(min_length=8, max_length=72)

    @field_validator("old_password")
    @classmethod
    def check_old_password_bytes(cls, value: str) -> str:
        return validate_password_bytes(value)

    @field_validator("new_password")
    @classmethod
    def check_new_password_strength(cls, value: str) -> str:
        return validate_password_strength(value)

    @model_validator(mode="after")
    def check_passwords_differ(self) -> "PasswordChangeRequest":
        if self.old_password == self.new_password:
            raise ValueError("New password must be different from current password")
        return self
