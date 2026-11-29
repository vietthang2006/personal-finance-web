"""Update imports schema.

Revision ID: 0008_imports_schema_update
Revises: 0007_transactions_schema_update
Create Date: 2026-10-31
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql


revision = "0008_imports_schema_update"
down_revision = "0007_transactions_schema_update"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = inspect(bind)

    # 1. Update import_batches table
    batch_cols = {c["name"] for c in insp.get_columns("import_batches")}
    if "file_name" not in batch_cols:
        op.add_column(
            "import_batches",
            sa.Column("file_name", sa.String(length=255), nullable=False, server_default="statement.csv"),
        )
    if "total_rows" not in batch_cols:
        op.add_column(
            "import_batches",
            sa.Column("total_rows", sa.Integer(), nullable=False, server_default="0"),
        )
    if "imported_rows" not in batch_cols:
        op.add_column(
            "import_batches",
            sa.Column("imported_rows", sa.Integer(), nullable=False, server_default="0"),
        )
    if "error_message" not in batch_cols:
        op.add_column(
            "import_batches",
            sa.Column("error_message", sa.Text(), nullable=True),
        )

    op.execute("ALTER TABLE import_batches DROP CONSTRAINT IF EXISTS ck_import_batches_status;")
    op.create_check_constraint(
        "ck_import_batches_status",
        "import_batches",
        "status IN ('staged', 'previewed', 'confirmed', 'failed', 'expired')",
    )

    # 2. Update import_rows table
    row_cols = {c["name"] for c in insp.get_columns("import_rows")}
    if "tx_date" not in row_cols:
        op.add_column(
            "import_rows",
            sa.Column("tx_date", sa.Date(), nullable=True),
        )
    if "description" not in row_cols:
        op.add_column(
            "import_rows",
            sa.Column("description", sa.String(length=500), nullable=True),
        )
    if "merchant" not in row_cols:
        op.add_column(
            "import_rows",
            sa.Column("merchant", sa.String(length=150), nullable=True),
        )
    if "amount" not in row_cols:
        op.add_column(
            "import_rows",
            sa.Column("amount", sa.Numeric(precision=18, scale=2), nullable=True),
        )
    if "kind" not in row_cols:
        op.add_column(
            "import_rows",
            sa.Column("kind", sa.String(length=10), nullable=True),
        )
    if "transaction_id" not in row_cols:
        op.add_column(
            "import_rows",
            sa.Column("transaction_id", postgresql.UUID(as_uuid=True), nullable=True),
        )

    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'ck_import_rows_kind'
                  AND conrelid = 'import_rows'::regclass
            ) THEN
                ALTER TABLE import_rows
                ADD CONSTRAINT ck_import_rows_kind
                CHECK (kind IS NULL OR kind IN ('income', 'expense'));
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'fk_import_rows_transaction'
                  AND conrelid = 'import_rows'::regclass
            ) THEN
                ALTER TABLE import_rows
                ADD CONSTRAINT fk_import_rows_transaction
                FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL;
            END IF;
        END $$;
        """
    )

    op.execute("ALTER TABLE import_rows DROP CONSTRAINT IF EXISTS ck_import_rows_status;")
    op.create_check_constraint(
        "ck_import_rows_status",
        "import_rows",
        "status IN ('valid', 'duplicate', 'invalid', 'imported', 'skipped')",
    )


def downgrade() -> None:
    # 2. Revert import_rows table
    op.drop_constraint("ck_import_rows_status", "import_rows", type_="check")
    op.create_check_constraint(
        "ck_import_rows_status",
        "import_rows",
        "status IN ('valid', 'duplicate', 'invalid')",
    )
    op.drop_constraint("fk_import_rows_transaction", "import_rows", type_="foreignkey")
    op.drop_column("import_rows", "transaction_id")
    op.drop_constraint("ck_import_rows_kind", "import_rows", type_="check")
    op.drop_column("import_rows", "kind")
    op.drop_column("import_rows", "amount")
    op.drop_column("import_rows", "merchant")
    op.drop_column("import_rows", "description")
    op.drop_column("import_rows", "tx_date")

    # 1. Revert import_batches table
    op.drop_constraint("ck_import_batches_status", "import_batches", type_="check")
    op.create_check_constraint(
        "ck_import_batches_status",
        "import_batches",
        "status IN ('previewed', 'confirmed', 'failed', 'expired')",
    )
    op.drop_column("import_batches", "error_message")
    op.drop_column("import_batches", "imported_rows")
    op.drop_column("import_batches", "total_rows")
    op.drop_column("import_batches", "file_name")

