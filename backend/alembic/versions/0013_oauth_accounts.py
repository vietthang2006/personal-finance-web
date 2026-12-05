"""Add user_oauth_accounts table and make users.password_hash nullable for Google OAuth2 quick sign-in.

Revision ID: 0013_oauth_accounts
Revises: 0012_subcategory_user_owner
Create Date: 2026-11-30
"""

from alembic import op


revision = "0013_oauth_accounts"
down_revision = "0012_subcategory_user_owner"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Allow NULL password_hash for users created via OAuth providers (e.g. Google)
    op.execute(
        """
        ALTER TABLE users
        ALTER COLUMN password_hash DROP NOT NULL;
        """
    )

    # 2. Create user_oauth_accounts table (extensible for multiple OAuth providers)
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS user_oauth_accounts (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            provider VARCHAR(30) NOT NULL,
            provider_user_id VARCHAR(255) NOT NULL,
            provider_email VARCHAR(255) NOT NULL,
            avatar_url VARCHAR(500) NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            CONSTRAINT ck_user_oauth_provider CHECK (provider IN ('google')),
            CONSTRAINT ck_user_oauth_email_lowercase CHECK (provider_email = lower(provider_email)),
            CONSTRAINT uq_oauth_provider_user UNIQUE (provider, provider_user_id),
            CONSTRAINT uq_oauth_user_provider UNIQUE (user_id, provider)
        );
        """
    )

    op.execute(
        """
        CREATE INDEX IF NOT EXISTS ix_user_oauth_accounts_user_id
        ON user_oauth_accounts (user_id);
        """
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_user_oauth_accounts_user_id;")
    op.execute("DROP TABLE IF EXISTS user_oauth_accounts;")
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM users WHERE password_hash IS NULL) THEN
                ALTER TABLE users ALTER COLUMN password_hash SET NOT NULL;
            END IF;
        END $$;
        """
    )
