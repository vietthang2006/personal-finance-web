"""Add nullable user_id to transaction_subcategories for per-user ownership isolation.

Revision ID: 0012_subcategory_user_owner
Revises: 0011_goals_schema_update
Create Date: 2026-11-29
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql


revision = "0012_subcategory_user_owner"
down_revision = "0011_goals_schema_update"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Add nullable user_id to transaction_subcategories (NULL = system default, NOT NULL = user-owned)
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'transaction_subcategories' AND column_name = 'user_id'
            ) THEN
                ALTER TABLE transaction_subcategories
                ADD COLUMN user_id UUID NULL REFERENCES users(id) ON DELETE CASCADE;
            END IF;
        END $$;
        """
    )

    op.execute(
        """
        CREATE INDEX IF NOT EXISTS ix_transaction_subcategories_user_id
        ON transaction_subcategories (user_id);
        """
    )

    # 2. Backfill user_id for subcategories that belong to user-created categories
    op.execute(
        """
        UPDATE transaction_subcategories s
        SET user_id = c.user_id
        FROM transaction_categories c
        WHERE s.category_id = c.id
          AND c.user_id IS NOT NULL
          AND s.user_id IS NULL;
        """
    )

    # 3. Replace global UNIQUE (category_id, name) with partial unique indexes
    # so different users can add subcategories with the same name under a system category
    op.execute(
        "ALTER TABLE transaction_subcategories DROP CONSTRAINT IF EXISTS uq_transaction_subcategories_category_name;"
    )
    op.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS uq_subcategories_system_name
        ON transaction_subcategories (category_id, name)
        WHERE user_id IS NULL;
        """
    )
    op.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS uq_subcategories_user_name
        ON transaction_subcategories (category_id, user_id, name)
        WHERE user_id IS NOT NULL;
        """
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS uq_subcategories_user_name;")
    op.execute("DROP INDEX IF EXISTS uq_subcategories_system_name;")
    op.execute("DROP INDEX IF EXISTS ix_transaction_subcategories_user_id;")
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'transaction_subcategories' AND column_name = 'user_id'
            ) THEN
                ALTER TABLE transaction_subcategories DROP COLUMN user_id;
            END IF;
        END $$;
        """
    )
    op.create_unique_constraint(
        "uq_transaction_subcategories_category_name",
        "transaction_subcategories",
        ["category_id", "name"],
    )
