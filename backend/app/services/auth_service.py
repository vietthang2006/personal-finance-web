import hmac
import logging
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from fastapi import BackgroundTasks, Request
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.rate_limit import extract_client_ip, rate_limiter
from app.core.security import (
    DUMMY_PASSWORD_HASH,
    InvalidTokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_password_reset_token,
    hash_refresh_token,
    verify_password,
)
from app.models.user import PasswordResetToken, User, UserOAuthAccount, UserSession
from app.repositories import (
    AuditLogRepository,
    CurrencyRepository,
    OAuthAccountRepository,
    PasswordResetTokenRepository,
    UserRepository,
    UserSessionRepository,
)
from app.schemas.user import LoginRequest, TokenPair, UserCreate
from app.services.email_service import EmailService
from app.services.google_oauth_service import (
    GoogleOAuthError,
    GoogleOAuthNotConfiguredError,
    GoogleOAuthService,
)

if TYPE_CHECKING:
    from app.services.notification_service import NotificationService


logger = logging.getLogger(__name__)


class AuthenticationError(Exception):
    pass


class RegistrationError(Exception):
    pass


class PasswordResetError(Exception):
    pass


class AuthService:
    def __init__(
        self,
        db: Session | None = None,
        user_repo: UserRepository | None = None,
        session_repo: UserSessionRepository | None = None,
        currency_repo: CurrencyRepository | None = None,
        reset_token_repo: PasswordResetTokenRepository | None = None,
        audit_repo: AuditLogRepository | None = None,
        email_service: EmailService | None = None,
        oauth_repo: OAuthAccountRepository | None = None,
        google_oauth_service: GoogleOAuthService | None = None,
        notification_service: "NotificationService | None" = None,
    ) -> None:
        if db is not None:
            self.db = db
            self.user_repo = user_repo or UserRepository(db)
            self.session_repo = session_repo or UserSessionRepository(db)
            self.currency_repo = currency_repo or CurrencyRepository(db)
            self.reset_token_repo = reset_token_repo or PasswordResetTokenRepository(db)
            self.audit_repo = audit_repo or AuditLogRepository(db)
            self.oauth_repo = oauth_repo or OAuthAccountRepository(db)
        elif user_repo is not None:
            self.user_repo = user_repo
            self.db = user_repo.db
            self.session_repo = session_repo or UserSessionRepository(self.db)
            self.currency_repo = currency_repo or CurrencyRepository(self.db)
            self.reset_token_repo = reset_token_repo or PasswordResetTokenRepository(self.db)
            self.audit_repo = audit_repo
            self.oauth_repo = oauth_repo or OAuthAccountRepository(self.db)
        else:
            raise ValueError("Either db or repositories must be provided to AuthService")
        self.email_service = email_service or EmailService()
        self.google_oauth_service = google_oauth_service or GoogleOAuthService()
        self.notification_service = notification_service

    def register(self, data: UserCreate, request: Request) -> tuple[User, TokenPair]:
        if not self.currency_repo.exists(data.default_currency):
            raise RegistrationError("Unsupported default currency")

        user_role = self.user_repo.get_role_by_code("user")
        if user_role is None:
            raise RuntimeError("Required user role is missing; apply the database seed migration")

        # Always compute Bcrypt hash before hitting unique constraints to equalize timing
        pwd_hash = hash_password(data.password)

        user = User(
            email=data.email,
            username=data.username,
            password_hash=pwd_hash,
            full_name=data.full_name,
            default_currency=data.default_currency,
        )
        self.user_repo.create(user, role=user_role)

        pair = self._create_session(user, request)
        audit_repo = getattr(self, "audit_repo", None)
        if audit_repo is not None:
            audit_repo.log(
                action="USER_REGISTERED",
                entity_type="user_auth",
                actor_id=user.id,
                entity_id=str(user.id),
                ip_address=self._client_ip(request),
            )
        self.db.commit()
        self.user_repo.refresh(user)
        return user, pair

    def login(
        self,
        data: LoginRequest,
        request: Request,
        background_tasks: BackgroundTasks | None = None,
    ) -> tuple[User, TokenPair]:
        identifier = data.email.strip()
        user = (
            self.user_repo.get_by_email(identifier.lower(), load_roles=True)
            if "@" in identifier
            else self.user_repo.get_by_username(identifier, load_roles=True)
        )
        if user is None:
            # Equalize CPU timing against existing accounts to prevent Timing User Enumeration
            verify_password(data.password, DUMMY_PASSWORD_HASH)
            raise AuthenticationError("Invalid email or password")

        # Always run Bcrypt check first so locked/inactive/OAuth-only accounts take identical CPU time
        if user.password_hash:
            password_ok = verify_password(data.password, user.password_hash)
        else:
            verify_password(data.password, DUMMY_PASSWORD_HASH)
            password_ok = False

        if user.status != "active":
            raise AuthenticationError("Invalid email or password")

        now = datetime.now(timezone.utc)
        lockout_key = f"login_lock:{user.id}"
        client_ip = self._client_ip(request)
        audit_repo = getattr(self, "audit_repo", None)

        recent_failures = 0
        if audit_repo is not None:
            since = self._lockout_window_start(user, now)
            counted = audit_repo.count_recent_failed_logins(user.id, since)
            if isinstance(counted, int):
                recent_failures = counted

        if rate_limiter.is_locked_out(lockout_key) or recent_failures >= settings.login_max_failed_attempts:
            raise AuthenticationError("Invalid email or password")

        if not password_ok:
            attempt_num = recent_failures + 1
            if audit_repo is not None:
                audit_repo.log(
                    action="LOGIN_FAILED",
                    entity_type="user_auth",
                    actor_id=user.id,
                    entity_id=str(user.id),
                    changes={"attempt": attempt_num},
                    ip_address=client_ip,
                )
                if attempt_num >= settings.login_max_failed_attempts:
                    rate_limiter.set_lockout(lockout_key, settings.login_lockout_minutes * 60)
                    audit_repo.log(
                        action="ACCOUNT_TEMP_LOCKED",
                        entity_type="user_auth",
                        actor_id=user.id,
                        entity_id=str(user.id),
                        changes={"lockout_minutes": settings.login_lockout_minutes},
                        ip_address=client_ip,
                    )
                    self._dispatch_email(
                        background_tasks,
                        "send_account_locked_alert",
                        user.email,
                        settings.login_lockout_minutes,
                        client_ip,
                    )
                self.db.commit()
            elif attempt_num >= settings.login_max_failed_attempts:
                rate_limiter.set_lockout(lockout_key, settings.login_lockout_minutes * 60)

            raise AuthenticationError("Invalid email or password")

        rate_limiter.clear_lockout(lockout_key)
        self.user_repo.update_last_login(user, now)
        pair = self._create_session(user, request)
        if audit_repo is not None:
            audit_repo.log(
                action="LOGIN_SUCCESS",
                entity_type="user_auth",
                actor_id=user.id,
                entity_id=str(user.id),
                ip_address=client_ip,
            )
        self.db.commit()
        return user, pair

    def login_with_google(
        self,
        id_token: str,
        request: Request,
    ) -> tuple[User, TokenPair]:
        client_ip = self._client_ip(request)
        audit_repo = getattr(self, "audit_repo", None)

        try:
            google_info = self.google_oauth_service.verify_id_token(id_token)
        except GoogleOAuthNotConfiguredError:
            raise
        except GoogleOAuthError as exc:
            if audit_repo is not None:
                audit_repo.log(
                    action="LOGIN_GOOGLE_FAILED",
                    entity_type="user_auth",
                    actor_id=None,
                    entity_id=None,
                    changes={"reason": str(exc)},
                    ip_address=client_ip,
                )
                self.db.commit()
            raise AuthenticationError("Invalid Google ID token") from exc

        now = datetime.now(timezone.utc)
        oauth_account = self.oauth_repo.get_by_provider_user_id("google", google_info.sub)

        if oauth_account is not None:
            user = self.user_repo.get_by_id_with_roles(oauth_account.user_id)
            if user is None or user.status != "active":
                raise AuthenticationError("Account is not active")

            if oauth_account.provider_email != google_info.email:
                oauth_account.provider_email = google_info.email
            if google_info.avatar_url and oauth_account.avatar_url != google_info.avatar_url:
                oauth_account.avatar_url = google_info.avatar_url
            self.oauth_repo.update(oauth_account)
            audit_action = "LOGIN_GOOGLE_SUCCESS"
        else:
            existing_user = self.user_repo.get_by_email(google_info.email, load_roles=True)
            if existing_user is not None:
                if existing_user.status != "active":
                    raise AuthenticationError("Account is not active")
                user = existing_user
                self.oauth_repo.create(
                    UserOAuthAccount(
                        user_id=user.id,
                        provider="google",
                        provider_user_id=google_info.sub,
                        provider_email=google_info.email,
                        avatar_url=google_info.avatar_url,
                    )
                )
                audit_action = "OAUTH_ACCOUNT_LINKED"
            else:
                user_role = self.user_repo.get_role_by_code("user")
                if user_role is None:
                    raise RuntimeError("Required user role is missing; apply the database seed migration")

                username = self._generate_unique_username(google_info.email)
                user = User(
                    email=google_info.email,
                    username=username,
                    password_hash=None,
                    full_name=google_info.full_name,
                    default_currency="VND",
                )
                self.user_repo.create(user, role=user_role)
                self.oauth_repo.create(
                    UserOAuthAccount(
                        user_id=user.id,
                        provider="google",
                        provider_user_id=google_info.sub,
                        provider_email=google_info.email,
                        avatar_url=google_info.avatar_url,
                    )
                )
                audit_action = "USER_REGISTERED_GOOGLE"

        rate_limiter.clear_lockout(f"login_lock:{user.id}")
        self.user_repo.update_last_login(user, now)
        pair = self._create_session(user, request)

        if audit_repo is not None:
            audit_repo.log(
                action=audit_action,
                entity_type="user_auth",
                actor_id=user.id,
                entity_id=str(user.id),
                changes={"provider": "google"},
                ip_address=client_ip,
            )

        self.db.commit()
        return user, pair

    def _generate_unique_username(self, email: str) -> str:
        local_part = email.split("@", 1)[0]
        sanitized = re.sub(r"[^A-Za-z0-9_.-]+", "", local_part)
        if not any(ch.isascii() and ch.isalnum() for ch in sanitized):
            sanitized = "user"
        if len(sanitized) < 3:
            sanitized = f"user_{sanitized}"
        base = sanitized[:42]

        candidate = base
        for _ in range(20):
            if not self.user_repo.exists_by_username(candidate):
                return candidate
            candidate = f"{base}_{secrets.token_hex(3)}"
        return f"user_{secrets.token_hex(8)}"

    def rotate_refresh_token(self, token: str, request: Request | None = None) -> TokenPair:
        payload = self._decode(token)
        user_id = UUID(str(payload["sub"]))
        session_id = UUID(str(payload["sid"]))

        session = self.session_repo.get_by_id(session_id, for_update=True)
        now = datetime.now(timezone.utc)
        if session is None or session.user_id != user_id or session.expires_at <= now:
            raise AuthenticationError("Invalid or expired refresh token")

        token_matches = hmac.compare_digest(session.refresh_token_hash, hash_refresh_token(token))
        if session.revoked_at is not None or not token_matches:
            # Refresh Token Reuse Detection: old/revoked token replayed -> revoke all active sessions
            revoked_count = self.session_repo.revoke_all_by_user_id(user_id, now)
            audit_repo = getattr(self, "audit_repo", None)
            if audit_repo is not None:
                audit_repo.log(
                    action="REFRESH_TOKEN_REUSE_DETECTED",
                    entity_type="user_auth",
                    actor_id=user_id,
                    entity_id=str(user_id),
                    changes={
                        "compromised_session_id": str(session_id),
                        "revoked_sessions": revoked_count,
                    },
                    ip_address=self._client_ip(request) if request is not None else None,
                )
            self.db.commit()
            raise AuthenticationError("Invalid or expired refresh token")

        user = self.user_repo.get_active_by_id_with_roles(user_id)
        if user is None:
            raise AuthenticationError("Invalid or expired refresh token")

        refresh = create_refresh_token(user.id, session.id, session.expires_at)
        self.session_repo.update_hash(session, hash_refresh_token(refresh))
        self.db.commit()
        return TokenPair(
            access_token=create_access_token(
                user.id,
                [role.code for role in user.roles],
                session_id=session.id,
            ),
            refresh_token=refresh,
        )

    def revoke_refresh_token(self, token: str) -> None:
        payload = self._decode(token)
        session_id = UUID(str(payload["sid"]))
        user_id = UUID(str(payload["sub"]))

        session = self.session_repo.get_by_id(session_id, for_update=True)
        if (
            session is None
            or session.user_id != user_id
            or not hmac.compare_digest(session.refresh_token_hash, hash_refresh_token(token))
        ):
            raise AuthenticationError("Invalid refresh token")

        if session.revoked_at is None:
            self.session_repo.revoke(session)
            self.db.commit()

    def request_password_reset(
        self,
        email: str,
        request: Request,
        background_tasks: BackgroundTasks | None = None,
    ) -> None:
        user = self.user_repo.get_by_email(email)
        if user is None or user.status != "active":
            return

        now = datetime.now(timezone.utc)
        if settings.password_reset_cooldown_seconds > 0 and hasattr(
            self.reset_token_repo, "has_recent_active_token"
        ):
            cooldown_since = now - timedelta(seconds=settings.password_reset_cooldown_seconds)
            if self.reset_token_repo.has_recent_active_token(user.id, cooldown_since) is True:
                return

        raw_token = secrets.token_urlsafe(32)
        expires_at = now + timedelta(minutes=settings.password_reset_token_expire_minutes)
        client_ip = self._client_ip(request)
        headers = getattr(request, "headers", None) or {}

        self.reset_token_repo.revoke_active_for_user(user.id, now)
        self.reset_token_repo.create(
            PasswordResetToken(
                user_id=user.id,
                token_hash=hash_password_reset_token(raw_token),
                expires_at=expires_at,
                ip_address=client_ip,
                user_agent=(headers.get("user-agent", "")[:255] or None),
            )
        )
        audit_repo = getattr(self, "audit_repo", None)
        if audit_repo is not None:
            audit_repo.log(
                action="PASSWORD_RESET_REQUESTED",
                entity_type="user_auth",
                actor_id=user.id,
                entity_id=str(user.id),
                ip_address=client_ip,
            )
        self.db.commit()

        self._dispatch_email(
            background_tasks,
            "send_password_reset_email",
            user.email,
            raw_token,
            settings.password_reset_token_expire_minutes,
        )

    def reset_password(
        self,
        token: str,
        new_password: str,
        *,
        ip_address: str | None = None,
        background_tasks: BackgroundTasks | None = None,
    ) -> None:
        now = datetime.now(timezone.utc)
        reset_token = self.reset_token_repo.get_by_hash(
            hash_password_reset_token(token), for_update=True
        )
        if (
            reset_token is None
            or reset_token.expires_at <= now
            or reset_token.used_at is not None
            or reset_token.revoked_at is not None
        ):
            raise PasswordResetError("Invalid or expired password reset token")

        user = self.user_repo.get_by_id_for_update(reset_token.user_id)
        if user is None or user.status != "active":
            raise PasswordResetError("Invalid or expired password reset token")

        lowered_new = new_password.strip().lower()
        user_email = getattr(user, "email", None)
        if isinstance(user_email, str):
            local_part = user_email.strip().lower().split("@", 1)[0]
            if len(local_part) >= 3 and local_part in lowered_new:
                raise PasswordResetError("Password must not contain email identifier")
        user_username = getattr(user, "username", None)
        if isinstance(user_username, str):
            clean_username = user_username.strip().lower()
            if len(clean_username) >= 3 and clean_username in lowered_new:
                raise PasswordResetError("Password must not contain username")

        user.password_hash = hash_password(new_password)
        self.reset_token_repo.mark_used(reset_token, now)
        self.reset_token_repo.revoke_active_for_user(user.id, now)
        self.session_repo.revoke_all_by_user_id(user.id, now)
        rate_limiter.clear_lockout(f"login_lock:{user.id}")

        audit_repo = getattr(self, "audit_repo", None)
        if audit_repo is not None:
            audit_repo.log(
                action="PASSWORD_RESET_COMPLETED",
                entity_type="user_auth",
                actor_id=user.id,
                entity_id=str(user.id),
                ip_address=ip_address,
            )

        notif_service = getattr(self, "notification_service", None)
        if notif_service is not None:
            ip_label = ip_address or "không xác định"
            notif_service.emit(
                user.id,
                kind="security_password_changed",
                title="Mật khẩu tài khoản đã được đặt lại",
                body=(
                    f"Mật khẩu của bạn vừa được đặt lại thành công (IP: {ip_label}) "
                    "và toàn bộ phiên đăng nhập cũ đã bị thu hồi."
                ),
                idempotency_key=f"pwd_changed:{user.id}:{int(now.timestamp())}",
                metadata={
                    "ip_address": ip_address,
                    "source": "reset_password",
                },
                commit=False,
            )

        self.db.commit()

        if isinstance(user_email, str) and user_email:
            self._dispatch_email(
                background_tasks,
                "send_password_changed_alert",
                user_email,
                ip_address,
            )

    def _create_session(self, user: User, request: Request) -> TokenPair:
        expires_at = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
        session_id = uuid4()
        refresh = create_refresh_token(user.id, session_id, expires_at)
        client_ip = self._client_ip(request)
        headers = getattr(request, "headers", None) or {}

        session = UserSession(
            id=session_id,
            user_id=user.id,
            refresh_token_hash=hash_refresh_token(refresh),
            expires_at=expires_at,
            ip_address=client_ip,
            user_agent=headers.get("user-agent", "")[:255] or None,
        )
        self.session_repo.create(session)
        return TokenPair(
            access_token=create_access_token(
                user.id,
                [role.code for role in user.roles],
                session_id=session_id,
            ),
            refresh_token=refresh,
        )

    @staticmethod
    def _lockout_window_start(user: User, now: datetime) -> datetime:
        window_start = now - timedelta(minutes=settings.login_lockout_minutes)
        last_login = getattr(user, "last_login_at", None)
        if isinstance(last_login, datetime):
            normalized = (
                last_login
                if last_login.tzinfo is not None
                else last_login.replace(tzinfo=timezone.utc)
            )
            if normalized > window_start:
                return normalized
        return window_start

    def _dispatch_email(
        self,
        background_tasks: BackgroundTasks | None,
        method_name: str,
        *args: object,
    ) -> None:
        email_service = getattr(self, "email_service", None)
        if email_service is None:
            return
        fn = getattr(email_service, method_name, None)
        if fn is None:
            return
        if background_tasks is not None:
            background_tasks.add_task(fn, *args)
        else:
            fn(*args)

    @staticmethod
    def _client_ip(request: Request | None) -> str | None:
        if request is None:
            return None
        return extract_client_ip(request)

    @staticmethod
    def _decode(token: str) -> dict[str, object]:
        try:
            return decode_token(token, "refresh")
        except InvalidTokenError as exc:
            raise AuthenticationError(str(exc)) from exc
