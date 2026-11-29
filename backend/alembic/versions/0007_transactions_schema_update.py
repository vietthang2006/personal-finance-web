"""Update transactions and transfers schema.

Revision ID: 0007_transactions_schema_update
Revises: 0006_transaction_category_seed
Create Date: 2026-10-31
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql


revision = "0007_transactions_schema_update"
down_revision = "0006_transaction_category_seed"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = inspect(bind)

    # 1. Add icon to transaction_categories
    cat_cols = {c["name"] for c in insp.get_columns("transaction_categories")}
    if "icon" not in cat_cols:
        op.add_column(
            "transaction_categories",
            sa.Column("icon", sa.String(length=50), nullable=True),
        )

    # 2. Add UNIQUE (user_id, name) to tags
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'uq_tags_user_name'
                  AND conrelid = 'tags'::regclass
            ) THEN
                ALTER TABLE tags
                ADD CONSTRAINT uq_tags_user_name UNIQUE (user_id, name);
            END IF;
        END $$;
        """
    )

    # 3. Add import_batch_id and recurring_id to transactions
    tx_cols = {c["name"] for c in insp.get_columns("transactions")}
    if "import_batch_id" not in tx_cols:
        op.add_column(
            "transactions",
            sa.Column("import_batch_id", postgresql.UUID(as_uuid=True), nullable=True),
        )
    if "recurring_id" not in tx_cols:
        op.add_column(
            "transactions",
            sa.Column("recurring_id", postgresql.UUID(as_uuid=True), nullable=True),
        )

    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'fk_transactions_import_batch'
                  AND conrelid = 'transactions'::regclass
            ) THEN
                ALTER TABLE transactions
                ADD CONSTRAINT fk_transactions_import_batch
                FOREIGN KEY (import_batch_id) REFERENCES import_batches(id) ON DELETE SET NULL;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'fk_transactions_recurring'
                  AND conrelid = 'transactions'::regclass
            ) THEN
                ALTER TABLE transactions
                ADD CONSTRAINT fk_transactions_recurring
                FOREIGN KEY (recurring_id) REFERENCES recurring_transactions(id) ON DELETE SET NULL;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'uq_tx_recurring_day'
                  AND conrelid = 'transactions'::regclass
            ) THEN
                ALTER TABLE transactions
                ADD CONSTRAINT uq_tx_recurring_day UNIQUE (recurring_id, transaction_date);
            END IF;
        END $$;
        """
    )

    # 4. Add purpose to transfers with default and check constraint
    transfer_cols = {c["name"] for c in insp.get_columns("transfers")}
    if "purpose" not in transfer_cols:
        op.add_column(
            "transfers",
            sa.Column("purpose", sa.String(length=30), nullable=False, server_default="internal"),
        )
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'ck_transfers_purpose'
                  AND conrelid = 'transfers'::regclass
            ) THEN
                ALTER TABLE transfers
                ADD CONSTRAINT ck_transfers_purpose
                CHECK (purpose IN ('internal', 'credit_card_payment'));
            END IF;
        END $$;
        """
    )


def downgrade() -> None:
    op.drop_constraint("ck_transfers_purpose", "transfers", type_="check")
    op.drop_column("transfers", "purpose")

    op.drop_constraint("uq_tx_recurring_day", "transactions", type_="unique")
    op.drop_constraint("fk_transactions_recurring", "transactions", type_="foreignkey")
    op.drop_column("transactions", "recurring_id")
    op.drop_constraint("fk_transactions_import_batch", "transactions", type_="foreignkey")
    op.drop_column("transactions", "import_batch_id")

    op.drop_constraint("uq_tags_user_name", "tags", type_="unique")

    op.drop_column("transaction_categories", "icon")

