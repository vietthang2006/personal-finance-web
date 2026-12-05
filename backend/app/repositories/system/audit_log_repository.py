from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.system import AuditLog
from app.models.user import User
from app.repositories.base import BaseRepository


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _normalize_json_value(value: Any) -> Any:
    """Recursively converts Decimal, UUID, date, and datetime objects into JSON-serializable primitives."""
    if isinstance(value, (Decimal, UUID)):
        return str(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(k): _normalize_json_value(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_normalize_json_value(item) for item in value]
    return value


class AuditLogRepository(BaseRepository[AuditLog]):
    def __init__(self, db: Session) -> None:
        super().__init__(db)

    def log(
        self,
        action: str,
        entity_type: str,
        actor_id: UUID | None = None,
        entity_id: str | None = None,
        changes: dict[str, Any] | None = None,
        ip_address: str | None = None,
    ) -> AuditLog:
        safe_changes = _normalize_json_value(changes) if changes is not None else None
        audit = AuditLog(
            actor_id=actor_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            changes=safe_changes,
            ip_address=ip_address,
        )
        self.db.add(audit)
        self.db.flush()
        return audit

    def count_recent_failed_logins(self, user_id: UUID, since: datetime) -> int:
        """
        Counts LOGIN_FAILED events for user_id since the given timestamp.
        Uses composite B-Tree index ix_audit_logs_entity (entity_type, entity_id, created_at).
        """
        stmt = (
            select(func.count())
            .select_from(AuditLog)
            .where(
                AuditLog.entity_type == "user_auth",
                AuditLog.entity_id == str(user_id),
                AuditLog.action == "LOGIN_FAILED",
                AuditLog.created_at >= since,
            )
        )
        return int(self.db.scalar(stmt) or 0)

    def count_actions_since(self, actions: list[str], since: datetime) -> dict[str, int]:
        if not actions:
            return {}
        stmt = (
            select(AuditLog.action, func.count())
            .where(AuditLog.action.in_(actions), AuditLog.created_at >= since)
            .group_by(AuditLog.action)
        )
        counts = {action: 0 for action in actions}
        for action, count in self.db.execute(stmt).all():
            counts[str(action)] = int(count)
        return counts

    def list_logs(
        self,
        *,
        action: str | None = None,
        entity_type: str | None = None,
        actor_id: UUID | None = None,
        q: str | None = None,
        from_dt: datetime | None = None,
        to_dt: datetime | None = None,
        offset: int = 0,
        limit: int = 50,
    ) -> tuple[list[tuple[AuditLog, str | None, str | None]], int]:
        conditions = []
        if action:
            conditions.append(AuditLog.action == action.strip())
        if entity_type:
            conditions.append(AuditLog.entity_type == entity_type.strip())
        if actor_id is not None:
            conditions.append(AuditLog.actor_id == actor_id)
        if from_dt is not None:
            conditions.append(AuditLog.created_at >= from_dt)
        if to_dt is not None:
            conditions.append(AuditLog.created_at <= to_dt)
        if q:
            cleaned = q.strip()
            if cleaned:
                pattern = f"%{_escape_like(cleaned)}%"
                conditions.append(
                    or_(
                        User.email.ilike(pattern, escape="\\"),
                        User.username.ilike(pattern, escape="\\"),
                        AuditLog.entity_id.ilike(pattern, escape="\\"),
                        AuditLog.action.ilike(pattern, escape="\\"),
                    )
                )

        base_join = AuditLog.__table__.outerjoin(User.__table__, AuditLog.actor_id == User.id)
        total_stmt = select(func.count()).select_from(base_join).where(*conditions)
        total = int(self.db.scalar(total_stmt) or 0)

        rows_stmt = (
            select(AuditLog, User.email, User.username)
            .outerjoin(User, AuditLog.actor_id == User.id)
            .where(*conditions)
            .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = [(row[0], row[1], row[2]) for row in self.db.execute(rows_stmt).all()]
        return rows, total
