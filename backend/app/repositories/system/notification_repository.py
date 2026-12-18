from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.models.system import Notification
from app.repositories.base import BaseRepository


class NotificationRepository(BaseRepository[Notification]):
    def __init__(self, db: Session) -> None:
        super().__init__(db)

    def _is_postgresql(self) -> bool:
        bind = getattr(self.db, "bind", None)
        dialect = getattr(bind, "dialect", None)
        return getattr(dialect, "name", None) == "postgresql"

    def create(self, notification: Notification) -> Notification:
        self.db.add(notification)
        self.db.flush()
        return notification

    def create_idempotent(
        self,
        notification: Notification,
        *,
        reopen_if_exists: bool = False,
    ) -> tuple[Notification, bool]:
        """Inserts a notification safely with idempotency_key deduplication.

        Returns `(notification, created)`. When `reopen_if_exists=True` and a row
        with the same `(user_id, idempotency_key)` already exists, its content is
        refreshed and status is reopened to `unread`.
        """
        now = datetime.now(timezone.utc)

        if self._is_postgresql():
            stmt = (
                pg_insert(Notification)
                .values(
                    user_id=notification.user_id,
                    kind=notification.kind,
                    title=notification.title,
                    body=notification.body,
                    status=notification.status or "unread",
                    idempotency_key=notification.idempotency_key,
                    meta=notification.meta,
                )
                .on_conflict_do_nothing(index_elements=["user_id", "idempotency_key"])
                .returning(Notification)
            )
            inserted = self.db.scalar(stmt)
            if inserted is not None:
                self.db.flush()
                return inserted, True

            existing = self.get_by_idempotency_key(
                notification.user_id, notification.idempotency_key
            )
            if existing is not None:
                if reopen_if_exists:
                    existing.title = notification.title
                    existing.body = notification.body
                    existing.meta = notification.meta
                    existing.status = "unread"
                    existing.read_at = None
                    existing.created_at = now
                    self.db.flush()
                return existing, False

        # Fallback for non-PostgreSQL backends or mocked sessions in unit tests
        existing = self.get_by_idempotency_key(
            notification.user_id, notification.idempotency_key
        )
        if existing is not None:
            if reopen_if_exists:
                existing.title = notification.title
                existing.body = notification.body
                existing.meta = notification.meta
                existing.status = "unread"
                existing.read_at = None
                existing.created_at = now
                self.db.flush()
            return existing, False

        created = self.create(notification)
        return created, True

    def get_by_id(self, notification_id: UUID, user_id: UUID) -> Notification | None:
        stmt = select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
        return self.db.scalar(stmt)

    def get_by_idempotency_key(self, user_id: UUID, idempotency_key: str) -> Notification | None:
        stmt = select(Notification).where(
            Notification.user_id == user_id,
            Notification.idempotency_key == idempotency_key,
        )
        return self.db.scalar(stmt)

    def list_by_user(
        self,
        user_id: UUID,
        status: str | None = None,
        kind: str | None = None,
        offset: int = 0,
        limit: int = 50,
    ) -> list[Notification]:
        stmt = select(Notification).where(Notification.user_id == user_id)
        if status is not None:
            stmt = stmt.where(Notification.status == status)
        if kind is not None:
            stmt = stmt.where(Notification.kind == kind)
        stmt = (
            stmt.order_by(Notification.created_at.desc(), Notification.id.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def count_by_user(
        self,
        user_id: UUID,
        status: str | None = None,
        kind: str | None = None,
    ) -> int:
        stmt = (
            select(func.count())
            .select_from(Notification)
            .where(Notification.user_id == user_id)
        )
        if status is not None:
            stmt = stmt.where(Notification.status == status)
        if kind is not None:
            stmt = stmt.where(Notification.kind == kind)
        return int(self.db.scalar(stmt) or 0)

    def count_unread(self, user_id: UUID) -> int:
        return self.count_by_user(user_id, status="unread")

    def mark_as_read(self, notification_id: UUID, user_id: UUID) -> Notification | None:
        notification = self.get_by_id(notification_id, user_id)
        if notification is not None and notification.status != "read":
            notification.status = "read"
            notification.read_at = datetime.now(timezone.utc)
            self.db.flush()
        return notification

    def mark_many_as_read(
        self,
        user_id: UUID,
        *,
        notification_ids: list[UUID] | None = None,
        kind: str | None = None,
    ) -> int:
        now = datetime.now(timezone.utc)
        stmt = (
            update(Notification)
            .where(
                Notification.user_id == user_id,
                Notification.status == "unread",
            )
            .values(status="read", read_at=now)
        )
        if notification_ids:
            stmt = stmt.where(Notification.id.in_(notification_ids))
        if kind is not None:
            stmt = stmt.where(Notification.kind == kind)
        result = self.db.execute(stmt)
        self.db.flush()
        return int(result.rowcount or 0)

    def delete_by_id(self, notification_id: UUID, user_id: UUID) -> bool:
        notification = self.get_by_id(notification_id, user_id)
        if notification is None:
            return False
        self.db.delete(notification)
        self.db.flush()
        return True

    def delete_read_by_user(self, user_id: UUID) -> int:
        stmt = delete(Notification).where(
            Notification.user_id == user_id,
            Notification.status == "read",
        )
        result = self.db.execute(stmt)
        self.db.flush()
        return int(result.rowcount or 0)
