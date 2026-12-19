from functools import lru_cache
import json
import logging
from pathlib import Path
import secrets
from typing import Annotated, Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


logger = logging.getLogger(__name__)
BACKEND_DIR = Path(__file__).resolve().parents[2]

WEAK_SECRET_PLACEHOLDERS = frozenset(
    {
        "replace-with-a-random-secret-of-at-least-32-characters",
        "changeme",
        "secret",
        "secret_key",
        "your-secret-key",
        "personal-finance-secret-key",
    }
)


def _generate_ephemeral_secret() -> SecretStr:
    logger.warning(
        "SECRET_KEY is not configured in environment/.env; generated an ephemeral key. "
        "Configure a persistent SECRET_KEY (>=32 chars) for production or multi-worker deployments."
    )
    return SecretStr(secrets.token_urlsafe(48))


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/personal_finance_db"
    secret_key: SecretStr = Field(default_factory=_generate_ephemeral_secret)
    algorithm: Literal["HS256", "HS384", "HS512"] = "HS256"
    access_token_expire_minutes: int = Field(default=15, gt=0)
    refresh_token_expire_days: int = Field(default=30, gt=0)
    password_reset_token_expire_minutes: int = Field(default=30, gt=0)
    password_reset_cooldown_seconds: int = Field(default=120, ge=0)

    # Brute-force & rate limiting controls
    rate_limit_enabled: bool = True
    trusted_proxies: list[str] = Field(default_factory=lambda: ["127.0.0.1", "::1"])
    login_max_failed_attempts: int = Field(default=5, gt=0)
    login_lockout_minutes: int = Field(default=15, gt=0)

    rate_limit_login_ip_requests: int = Field(default=10, gt=0)
    rate_limit_login_ip_window_seconds: int = Field(default=60, gt=0)
    rate_limit_login_account_requests: int = Field(default=5, gt=0)
    rate_limit_login_account_window_seconds: int = Field(default=300, gt=0)
    rate_limit_register_ip_requests: int = Field(default=5, gt=0)
    rate_limit_register_ip_window_seconds: int = Field(default=900, gt=0)
    rate_limit_forgot_ip_requests: int = Field(default=5, gt=0)
    rate_limit_forgot_ip_window_seconds: int = Field(default=900, gt=0)
    rate_limit_reset_ip_requests: int = Field(default=5, gt=0)
    rate_limit_reset_ip_window_seconds: int = Field(default=900, gt=0)
    rate_limit_refresh_ip_requests: int = Field(default=30, gt=0)
    rate_limit_refresh_ip_window_seconds: int = Field(default=60, gt=0)
    rate_limit_password_change_requests: int = Field(default=5, gt=0)
    rate_limit_password_change_window_seconds: int = Field(default=900, gt=0)
    rate_limit_google_ip_requests: int = Field(default=15, gt=0)
    rate_limit_google_ip_window_seconds: int = Field(default=60, gt=0)

    # Google OAuth2 (Google Identity Services ID Token flow)
    google_oauth_enabled: bool = False
    google_client_id: str | None = None
    google_oauth_timeout_seconds: int = Field(default=10, gt=0)

    # SMTP configuration for password reset & security alerts
    smtp_enabled: bool = False
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = Field(default=587, gt=0, le=65535)
    smtp_username: str | None = None
    smtp_password: SecretStr | None = None
    smtp_from_email: str = "noreply@personalfinance.local"
    smtp_from_name: str = "Personal Finance"
    smtp_use_tls: bool = True
    smtp_timeout_seconds: int = Field(default=10, gt=0)
    frontend_base_url: str = "http://localhost:5173"
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )

    # MinIO S3 object storage for transaction attachments (false = local disk fallback)
    minio_enabled: bool = False
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str | None = None
    minio_secret_key: SecretStr | None = None
    minio_bucket: str = "attachments"
    minio_secure: bool = False

    # Vietnam Market Catalog Sync (Gold SJC XML & VN Stock/ETF EOD JSON)
    market_gold_api_url: str = "https://sjc.com.vn/xml/tygiavang.xml"
    market_stock_api_url: str = "https://dchart-api.vndirect.com.vn/dchart/history"
    market_sync_timeout_seconds: int = Field(default=12, gt=0)
    market_sync_cooldown_minutes: int = Field(default=15, ge=0)
    market_sync_scheduler_enabled: bool = False
    market_sync_timezone: str = "Asia/Ho_Chi_Minh"
    market_sync_cron_hours: str = "9,15"
    market_sync_cron_minute: int = Field(default=30, ge=0, le=59)

    app_name: str = "Personal Finance API"
    debug: bool = False

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_and_validate_cors_origins(cls, value: object) -> list[str]:
        if value is None:
            return ["http://localhost:5173", "http://127.0.0.1:5173"]

        items: list[object]
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                items = []
            elif stripped.startswith("["):
                try:
                    parsed = json.loads(stripped)
                except json.JSONDecodeError as exc:
                    raise ValueError(
                        "CORS_ORIGINS must be a valid JSON array or comma-separated list"
                    ) from exc
                if not isinstance(parsed, list):
                    raise ValueError("CORS_ORIGINS JSON value must be a list of origins")
                items = parsed
            else:
                items = stripped.split(",")
        elif isinstance(value, (list, tuple, set)):
            items = list(value)
        else:
            raise ValueError("CORS_ORIGINS must be a list of strings or a comma-separated string")

        cleaned: list[str] = []
        for item in items:
            origin = str(item).strip()
            if not origin:
                continue
            if origin == "*":
                raise ValueError(
                    "CORS_ORIGINS must not contain wildcard '*' when credentials are enabled"
                )
            cleaned.append(origin)
        return cleaned

    @field_validator("secret_key", mode="before")
    @classmethod
    def validate_secret_key_strength(cls, value: object) -> object:
        raw = value.get_secret_value() if isinstance(value, SecretStr) else str(value)
        cleaned = raw.strip()
        if len(cleaned) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters long")
        if cleaned.lower() in WEAK_SECRET_PLACEHOLDERS:
            raise ValueError("SECRET_KEY must not use an example or placeholder value")
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
