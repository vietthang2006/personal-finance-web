"""Add metadata JSONB column and unread partial index to notifications table.

Revision ID: 0014_notification_metadata_and_index
Revises: 0013_oauth_accounts
Create Date: 2026-12-16
"""

from alembic import op


revision = "0014_notification_metadata_and_index"
down_revision = "0013_oauth_accounts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE notifications
        ADD COLUMN IF NOT EXISTS metadata JSONB NULL;
        """
    )
    op.execute(
        """
        CREATE INDEX IF NOT EXISTS ix_notifications_user_unread
        ON notifications (user_id, created_at DESC)
        WHERE status = 'unread';
        """
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_notifications_user_unread;")
    op.execute("ALTER TABLE notifications DROP COLUMN IF EXISTS metadata;")
