from datetime import datetime, timezone
from typing import TYPE_CHECKING
from uuid import UUID

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from app.core.security import hash_password, validate_password_strength, verify_password
from app.models.user import User
from app.repositories import (
    AuditLogRepository,
    CurrencyRepository,
    UserRepository,
    UserSessionRepository,
)
from app.schemas.user import UserUpdate

if TYPE_CHECKING:
    from app.services.email_service import EmailService
    from app.services.notification_service import NotificationService


class UserServiceError(Exception):
    pass


class UserNotFoundError(UserServiceError):
    pass


class UserValidationError(UserServiceError):
    pass


class InvalidPasswordError(UserServiceError):
    pass


class UserService:
    def __init__(
        self,
        db: Session | None = None,
        user_repo: UserRepository | None = None,
        currency_repo: CurrencyRepository | None = None,
        session_repo: UserSessionRepository | None = None,
        audit_repo: AuditLogRepository | None = None,
        email_service: "EmailService | None" = None,
        notification_service: "NotificationService | None" = None,
    ) -> None:
        if db is not None:
            self.db = db
            self.user_repo = user_repo or UserRepository(db)
            self.currency_repo = currency_repo or CurrencyRepository(db)
            self.session_repo = session_repo or UserSessionRepository(db)
            self.audit_repo = audit_repo or AuditLogRepository(db)
        elif user_repo is not None:
            self.user_repo = user_repo
            self.db = user_repo.db
            self.currency_repo = currency_repo or CurrencyRepository(self.db)
            self.session_repo = session_repo
            self.audit_repo = audit_repo
        else:
            raise ValueError("Either db or user_repo must be provided to UserService")
        self.email_service = email_service
        self.notification_service = notification_service

    def get_by_id(self, user_id: UUID, load_roles: bool = False) -> User | None:
        if load_roles:
            return self.user_repo.get_by_id_with_roles(user_id)
        return self.user_repo.get_by_id(user_id)

    def get_active_user(self, user_id: UUID, load_roles: bool = False) -> User:
        user = (
            self.user_repo.get_active_by_id_with_roles(user_id)
            if load_roles
            else self.user_repo.get_by_id(user_id)
        )
        if user is None or user.status != "active":
            raise UserNotFoundError("User not found or inactive")
        return user

    def get_by_email(self, email: str, load_roles: bool = False) -> User | None:
        return self.user_repo.get_by_email(email, load_roles=load_roles)

    def get_by_username(self, username: str, load_roles: bool = False) -> User | None:
        return self.user_repo.get_by_username(username, load_roles=load_roles)

    def update_profile(self, user: User, data: UserUpdate) -> User:
        if data.default_currency is not None:
            if not self.currency_repo.exists(data.default_currency):
                raise UserValidationError(f"Unsupported default currency: {data.default_currency}")
            user.default_currency = data.default_currency

        if data.full_name is not None:
            user.full_name = data.full_name
        if data.timezone is not None:
            user.timezone = data.timezone
        if data.language is not None:
            user.language = data.language

        self.user_repo.update(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def change_password(
        self,
        user: User,
        current_password: str,
        new_password: str,
        *,
        current_session_id: UUID | None = None,
        ip_address: str | None = None,
        background_tasks: BackgroundTasks | None = None,
    ) -> None:
        if current_password == new_password:
            raise UserValidationError("New password must be different from current password")

        try:
            validate_password_strength(
                new_password,
                email=getattr(user, "email", None),
                username=getattr(user, "username", None),
            )
        except ValueError as exc:
            raise UserValidationError(str(exc)) from exc

        if not user.password_hash or not verify_password(current_password, user.password_hash):
            raise InvalidPasswordError("Current password is not correct")

        now = datetime.now(timezone.utc)
        user.password_hash = hash_password(new_password)
        self.user_repo.update(user)

        session_repo = getattr(self, "session_repo", None)
        revoked_sessions = 0
        if session_repo is not None:
            revoked_sessions = session_repo.revoke_all_by_user_id(
                user.id,
                now,
                exclude_session_id=current_session_id,
            )

        audit_repo = getattr(self, "audit_repo", None)
        if audit_repo is not None:
            audit_repo.log(
                action="PASSWORD_CHANGED",
                entity_type="user_auth",
                actor_id=user.id,
                entity_id=str(user.id),
                changes={"revoked_other_sessions": revoked_sessions},
                ip_address=ip_address,
            )

        notif_service = getattr(self, "notification_service", None)
        if notif_service is not None:
            ip_label = ip_address or "không xác định"
            notif_service.emit(
                user.id,
                kind="security_password_changed",
                title="Mật khẩu tài khoản đã được thay đổi",
                body=(
                    f"Mật khẩu của bạn vừa được cập nhật (IP: {ip_label}). "
                    "Nếu không phải bạn thực hiện, hãy đặt lại mật khẩu ngay."
                ),
                idempotency_key=f"pwd_changed:{user.id}:{int(now.timestamp())}",
                metadata={
                    "ip_address": ip_address,
                    "revoked_other_sessions": revoked_sessions,
                    "source": "change_password",
                },
                commit=False,
            )

        self.db.commit()

        email_service = getattr(self, "email_service", None)
        if email_service is not None and getattr(user, "email", None):
            if background_tasks is not None:
                background_tasks.add_task(
                    email_service.send_password_changed_alert,
                    user.email,
                    ip_address,
                )
            else:
                email_service.send_password_changed_alert(user.email, ip_address)
