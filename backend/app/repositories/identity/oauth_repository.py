from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import UserOAuthAccount
from app.repositories.base import BaseRepository


class OAuthAccountRepository(BaseRepository[UserOAuthAccount]):
    def __init__(self, db: Session) -> None:
        super().__init__(db)

    def get_by_provider_user_id(
        self, provider: str, provider_user_id: str
    ) -> UserOAuthAccount | None:
        stmt = select(UserOAuthAccount).where(
            UserOAuthAccount.provider == provider,
            UserOAuthAccount.provider_user_id == provider_user_id,
        )
        return self.db.scalar(stmt)

    def get_by_user_and_provider(
        self, user_id: UUID, provider: str
    ) -> UserOAuthAccount | None:
        stmt = select(UserOAuthAccount).where(
            UserOAuthAccount.user_id == user_id,
            UserOAuthAccount.provider == provider,
        )
        return self.db.scalar(stmt)

    def list_by_user_id(self, user_id: UUID) -> list[UserOAuthAccount]:
        stmt = select(UserOAuthAccount).where(UserOAuthAccount.user_id == user_id)
        return list(self.db.scalars(stmt).all())

    def create(self, oauth_account: UserOAuthAccount) -> UserOAuthAccount:
        self.db.add(oauth_account)
        self.db.flush()
        return oauth_account

    def update(self, oauth_account: UserOAuthAccount) -> UserOAuthAccount:
        self.db.flush()
        return oauth_account
