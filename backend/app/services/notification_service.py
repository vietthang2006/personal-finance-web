from datetime import date
from decimal import Decimal
import logging
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.datetime_utils import compute_next_cycle_date, get_user_today
from app.core.errors import AppError
from app.models.system import Notification
from app.models.user import User
from app.repositories import AccountRepository, NotificationRepository
from app.schemas.notification import (
    NotificationClearReadResponse,
    NotificationListResponse,
    NotificationMarkReadRequest,
    NotificationMarkReadResponse,
    NotificationRead,
)


logger = logging.getLogger(__name__)


class NotificationServiceError(AppError):
    def __init__(self, message: str, status_code: int = 400, code: str = "NOTIFICATION_ERROR"):
        super().__init__(code=code, status_code=status_code, message=message)


class NotificationNotFoundError(NotificationServiceError):
    def __init__(self, message: str = "Notification not found"):
        super().__init__(message=message, status_code=404, code="NOTIFICATION_NOT_FOUND")


class NotificationValidationError(NotificationServiceError):
    def __init__(self, message: str = "Invalid notification request"):
        super().__init__(message=message, status_code=422, code="NOTIFICATION_VALIDATION_ERROR")


class NotificationService:
    def __init__(
        self,
        db: Session | None = None,
        notification_repo: NotificationRepository | None = None,
        account_repo: AccountRepository | None = None,
    ) -> None:
        if notification_repo is not None:
            self.notification_repo = notification_repo
            self.db = db if db is not None else getattr(notification_repo, "db", None)
        elif db is not None:
            self.db = db
            self.notification_repo = NotificationRepository(db)
        else:
            raise ValueError("Either db or notification_repo must be provided to NotificationService")

        if account_repo is not None:
            self.account_repo = account_repo
        elif self.db is not None:
            self.account_repo = AccountRepository(self.db)
        else:
            self.account_repo = None

    def emit(
        self,
        user_id: UUID,
        *,
        kind: str,
        title: str,
        body: str,
        idempotency_key: str,
        metadata: dict[str, Any] | None = None,
        reopen_if_exists: bool = False,
        commit: bool = False,
    ) -> tuple[Notification, bool]:
        """Centralized idempotent notification producer.

        Leaves transaction commit to the caller by default (`commit=False`) so
        notifications share the same ACID transaction as domain mutations.
        """
        notif = Notification(
            user_id=user_id,
            kind=kind[:50],
            title=title[:150],
            body=body,
            status="unread",
            idempotency_key=idempotency_key[:100],
            meta=metadata,
        )

        if hasattr(self.notification_repo, "create_idempotent"):
            saved, created = self.notification_repo.create_idempotent(
                notif, reopen_if_exists=reopen_if_exists
            )
        else:
            # Backward-compatible path when unit tests inject a minimal mock repo
            existing = self.notification_repo.get_by_idempotency_key(
                user_id, notif.idempotency_key
            )
            if existing is not None:
                if reopen_if_exists:
                    existing.title = notif.title
                    existing.body = notif.body
                    existing.meta = notif.meta
                    existing.status = "unread"
                    existing.read_at = None
                saved, created = existing, False
            else:
                saved = self.notification_repo.create(notif)
                created = True

        if commit and self.db is not None:
            self.db.commit()

        return saved, created

    def sync_credit_card_reminders(
        self,
        user: User,
        *,
        as_of: date | None = None,
    ) -> int:
        """Lazily evaluates active credit cards with debt and emits due-soon reminders.

        Emits at most one reminder per `(account, next_due_date, bucket)` where
        bucket is `'3d'` (2-3 days left) or `'1d'` (0-1 days left).
        """
        if self.account_repo is None:
            return 0

        today = get_user_today(getattr(user, "timezone", None), as_of=as_of)
        accounts = self.account_repo.list_by_user(user.id, include_archived=False)
        created_count = 0

        for acc in accounts:
            if acc.kind != "credit_card" or acc.due_day is None:
                continue
            if acc.current_balance >= Decimal("0"):
                continue

            next_due = compute_next_cycle_date(today, acc.due_day)
            days_left = (next_due - today).days
            if days_left > 3 or days_left < 0:
                continue

            bucket = "1d" if days_left <= 1 else "3d"
            debt_amount = abs(acc.current_balance)
            due_str = next_due.strftime("%d/%m/%Y")

            if days_left == 0:
                title = f"Đến hạn thanh toán thẻ hôm nay: {acc.name}"
                body = (
                    f"Thẻ tín dụng {acc.name} đến hạn thanh toán hôm nay ({due_str}) "
                    f"với dư nợ hiện tại {debt_amount:,.0f} {acc.currency_code}."
                )
            elif days_left == 1:
                title = f"Ngày mai đến hạn thanh toán thẻ: {acc.name}"
                body = (
                    f"Thẻ tín dụng {acc.name} sẽ đến hạn thanh toán vào ngày mai ({due_str}) "
                    f"với dư nợ hiện tại {debt_amount:,.0f} {acc.currency_code}."
                )
            else:
                title = f"Sắp đến hạn thanh toán thẻ: {acc.name}"
                body = (
                    f"Còn {days_left} ngày tới hạn thanh toán thẻ {acc.name} ({due_str}). "
                    f"Dư nợ hiện tại: {debt_amount:,.0f} {acc.currency_code}."
                )

            idempotency_key = f"cc_due:{acc.id}:{next_due.isoformat()}:{bucket}"
            _, created = self.emit(
                user.id,
                kind="credit_card_due_soon",
                title=title,
                body=body,
                idempotency_key=idempotency_key,
                metadata={
                    "account_id": str(acc.id),
                    "account_name": acc.name,
                    "due_date": next_due.isoformat(),
                    "days_until_due": days_left,
                    "debt_amount": format(debt_amount, ".2f"),
                    "currency_code": acc.currency_code,
                },
                reopen_if_exists=False,
                commit=False,
            )
            if created:
                created_count += 1

        if created_count > 0 and self.db is not None:
            try:
                self.db.commit()
            except Exception:
                self.db.rollback()
                logger.exception("Failed to commit credit card due reminders for user %s", user.id)
                return 0

        return created_count

    def list_notifications(
        self,
        user: User,
        *,
        status: str | None = None,
        kind: str | None = None,
        offset: int = 0,
        limit: int = 20,
        sync_reminders: bool = True,
    ) -> NotificationListResponse:
        if sync_reminders:
            try:
                self.sync_credit_card_reminders(user)
            except Exception:
                logger.exception("Lazy credit card reminder sync failed for user %s", user.id)

        items = self.notification_repo.list_by_user(
            user.id,
            status=status,
            kind=kind,
            offset=offset,
            limit=limit,
        )
        total = self.notification_repo.count_by_user(user.id, status=status, kind=kind)
        unread_count = self.notification_repo.count_unread(user.id)

        return NotificationListResponse(
            items=[NotificationRead.model_validate(item) for item in items],
            total=total,
            unread_count=unread_count,
            offset=offset,
            limit=limit,
            has_more=(offset + len(items)) < total,
        )

    def get_unread_count(
        self,
        user: User,
        *,
        sync_reminders: bool = True,
    ) -> int:
        if sync_reminders:
            try:
                self.sync_credit_card_reminders(user)
            except Exception:
                logger.exception("Lazy credit card reminder sync failed for user %s", user.id)
        return self.notification_repo.count_unread(user.id)

    def mark_as_read(self, user_id: UUID, notification_id: UUID) -> NotificationRead:
        notif = self.notification_repo.mark_as_read(notification_id, user_id)
        if notif is None:
            raise NotificationNotFoundError("Notification not found")
        if self.db is not None:
            self.db.commit()
            try:
                self.db.refresh(notif)
            except Exception:
                pass
        return NotificationRead.model_validate(notif)

    def mark_batch_as_read(
        self,
        user_id: UUID,
        data: NotificationMarkReadRequest | None = None,
    ) -> NotificationMarkReadResponse:
        notification_ids = data.notification_ids if data is not None else None
        kind = data.kind if data is not None else None
        updated_count = self.notification_repo.mark_many_as_read(
            user_id,
            notification_ids=notification_ids,
            kind=kind,
        )
        if self.db is not None:
            self.db.commit()
        unread_count = self.notification_repo.count_unread(user_id)
        return NotificationMarkReadResponse(
            updated_count=updated_count,
            unread_count=unread_count,
        )

    def delete_notification(self, user_id: UUID, notification_id: UUID) -> None:
        deleted = self.notification_repo.delete_by_id(notification_id, user_id)
        if not deleted:
            raise NotificationNotFoundError("Notification not found")
        if self.db is not None:
            self.db.commit()

    def clear_read_notifications(self, user_id: UUID) -> NotificationClearReadResponse:
        deleted_count = self.notification_repo.delete_read_by_user(user_id)
        if self.db is not None:
            self.db.commit()
        return NotificationClearReadResponse(deleted_count=deleted_count)
