from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.system import AuditLog
from app.repositories.base import BaseRepository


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
