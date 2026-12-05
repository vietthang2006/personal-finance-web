from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.user import Role, User, UserRole, UserSession
from app.repositories.base import BaseRepository


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


class UserRepository(BaseRepository[User]):
    def __init__(self, db: Session) -> None:
        super().__init__(db)

    def get_by_id(self, user_id: UUID) -> User | None:
        return self.db.get(User, user_id)

    def get_by_id_for_update(self, user_id: UUID) -> User | None:
        stmt = select(User).where(User.id == user_id).with_for_update()
        return self.db.scalar(stmt)

    def get_by_id_for_update_with_roles(self, user_id: UUID) -> User | None:
        stmt = (
            select(User)
            .options(selectinload(User.roles))
            .where(User.id == user_id)
            .with_for_update()
        )
        return self.db.scalar(stmt)

    def get_by_id_with_roles(self, user_id: UUID) -> User | None:
        stmt = (
            select(User)
            .options(selectinload(User.roles))
            .where(User.id == user_id)
        )
        return self.db.scalar(stmt)

    def get_by_id_with_roles_and_oauth(self, user_id: UUID) -> User | None:
        stmt = (
            select(User)
            .options(selectinload(User.roles), selectinload(User.oauth_accounts))
            .where(User.id == user_id)
        )
        return self.db.scalar(stmt)

    def get_active_by_id_with_roles(self, user_id: UUID) -> User | None:
        stmt = (
            select(User)
            .options(selectinload(User.roles))
            .where(User.id == user_id, User.status == "active")
        )
        return self.db.scalar(stmt)

    def get_active_by_id_and_session(
        self,
        user_id: UUID,
        session_id: UUID,
        now: datetime | None = None,
    ) -> User | None:
        check_time = now or datetime.now(timezone.utc)
        stmt = (
            select(User)
            .join(UserSession, UserSession.user_id == User.id)
            .options(selectinload(User.roles))
            .where(
                User.id == user_id,
                User.status == "active",
                UserSession.id == session_id,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at > check_time,
            )
        )
        return self.db.scalar(stmt)

    def get_by_email(self, email: str, load_roles: bool = False) -> User | None:
        stmt = select(User).where(func.lower(User.email) == email.strip().lower())
        if load_roles:
            stmt = stmt.options(selectinload(User.roles))
        return self.db.scalar(stmt)

    def get_by_username(self, username: str, load_roles: bool = False) -> User | None:
        stmt = select(User).where(User.username == username.strip())
        if load_roles:
            stmt = stmt.options(selectinload(User.roles))
        return self.db.scalar(stmt)

    def exists_by_email(self, email: str) -> bool:
        stmt = select(select(User).where(func.lower(User.email) == email.strip().lower()).exists())
        return bool(self.db.scalar(stmt))

    def exists_by_username(self, username: str) -> bool:
        stmt = select(select(User).where(User.username == username.strip()).exists())
        return bool(self.db.scalar(stmt))

    def get_role_by_code(self, code: str) -> Role | None:
        stmt = select(Role).where(Role.code == code)
        return self.db.scalar(stmt)

    def get_roles_by_codes(self, codes: list[str]) -> list[Role]:
        if not codes:
            return []
        stmt = select(Role).where(Role.code.in_(codes))
        return list(self.db.scalars(stmt).all())

    def count_active_admins(self) -> int:
        stmt = (
            select(func.count(func.distinct(User.id)))
            .select_from(User)
            .join(UserRole, UserRole.user_id == User.id)
            .join(Role, Role.id == UserRole.role_id)
            .where(User.status == "active", Role.code == "admin")
        )
        return int(self.db.scalar(stmt) or 0)

    def list_users(
        self,
        *,
        q: str | None = None,
        status: str | None = None,
        role: str | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[list[User], int]:
        conditions = []
        if q:
            cleaned = q.strip()
            if cleaned:
                pattern = f"%{_escape_like(cleaned)}%"
                conditions.append(
                    or_(
                        User.email.ilike(pattern, escape="\\"),
                        User.username.ilike(pattern, escape="\\"),
                        User.full_name.ilike(pattern, escape="\\"),
                    )
                )
        if status:
            conditions.append(User.status == status)
        if role:
            conditions.append(User.roles.any(Role.code == role))

        total_stmt = select(func.count()).select_from(User).where(*conditions)
        total = int(self.db.scalar(total_stmt) or 0)

        items_stmt = (
            select(User)
            .options(selectinload(User.roles))
            .where(*conditions)
            .order_by(User.created_at.desc(), User.id.desc())
            .offset(offset)
            .limit(limit)
        )
        items = list(self.db.scalars(items_stmt).all())
        return items, total

    def get_user_overview_stats(self, now: datetime | None = None) -> dict[str, int]:
        ref = now or datetime.now(timezone.utc)
        since_7d = ref - timedelta(days=7)
        since_30d = ref - timedelta(days=30)

        total = int(self.db.scalar(select(func.count()).select_from(User)) or 0)
        active = int(
            self.db.scalar(
                select(func.count()).select_from(User).where(User.status == "active")
            )
            or 0
        )
        locked = int(
            self.db.scalar(
                select(func.count()).select_from(User).where(User.status == "locked")
            )
            or 0
        )
        admins = int(
            self.db.scalar(
                select(func.count(func.distinct(User.id)))
                .select_from(User)
                .join(UserRole, UserRole.user_id == User.id)
                .join(Role, Role.id == UserRole.role_id)
                .where(Role.code == "admin")
            )
            or 0
        )
        new_7d = int(
            self.db.scalar(
                select(func.count()).select_from(User).where(User.created_at >= since_7d)
            )
            or 0
        )
        new_30d = int(
            self.db.scalar(
                select(func.count()).select_from(User).where(User.created_at >= since_30d)
            )
            or 0
        )
        return {
            "total": total,
            "active": active,
            "locked": locked,
            "admins": admins,
            "new_last_7_days": new_7d,
            "new_last_30_days": new_30d,
        }

    def create(self, user: User, role: Role | None = None) -> User:
        self.db.add(user)
        self.db.flush()
        if role is not None:
            user.roles.append(role)
            self.db.flush()
        return user

    def update_last_login(self, user: User, timestamp: datetime) -> None:
        user.last_login_at = timestamp
        self.db.flush()

    def update(self, user: User) -> User:
        self.db.flush()
        return user
