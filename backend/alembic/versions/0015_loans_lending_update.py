"""Extend loans and loan_payments for 2-way borrowing/lending, pending principal, and interest split.

Revision ID: 0015_loans_lending_update
Revises: 0014_notification_metadata
Create Date: 2026-12-19
"""

import sqlalchemy as sa
from alembic import op


revision = "0015_loans_lending_update"
down_revision = "0014_notification_metadata"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ------------------------------------------------------------------
    # 1. Extend loans table (idempotent)
    # ------------------------------------------------------------------
    op.execute("ALTER TABLE loans ALTER COLUMN account_id DROP NOT NULL;")
    op.execute("ALTER TABLE loans ADD COLUMN IF NOT EXISTS direction VARCHAR(12) NOT NULL DEFAULT 'borrowing';")
    op.execute("ALTER TABLE loans ADD COLUMN IF NOT EXISTS counterparty_name VARCHAR(120);")
    op.execute("ALTER TABLE loans ADD COLUMN IF NOT EXISTS counterparty_type VARCHAR(20) NOT NULL DEFAULT 'person';")
    op.execute("ALTER TABLE loans ADD COLUMN IF NOT EXISTS currency_code VARCHAR(3) NOT NULL DEFAULT 'VND';")
    op.execute("ALTER TABLE loans ADD COLUMN IF NOT EXISTS disbursement_tx_id UUID NULL;")
    op.execute("ALTER TABLE loans ADD COLUMN IF NOT EXISTS interest_type VARCHAR(20) NOT NULL DEFAULT 'none';")
    op.execute("ALTER TABLE loans ADD COLUMN IF NOT EXISTS term_months INTEGER NULL;")
    op.execute("ALTER TABLE loans ADD COLUMN IF NOT EXISTS note TEXT NULL;")
    op.execute("ALTER TABLE loans ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();")

    op.execute(
        """
        UPDATE loans
        SET counterparty_name = COALESCE(NULLIF(TRIM(lender), ''), name)
        WHERE counterparty_name IS NULL;
        """
    )
    op.execute("ALTER TABLE loans ALTER COLUMN counterparty_name SET NOT NULL;")

    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'fk_loans_currency_code' AND conrelid = 'loans'::regclass
            ) THEN
                ALTER TABLE loans
                ADD CONSTRAINT fk_loans_currency_code
                FOREIGN KEY (currency_code) REFERENCES currencies(code) ON DELETE RESTRICT;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'fk_loans_disbursement_tx' AND conrelid = 'loans'::regclass
            ) THEN
                ALTER TABLE loans
                ADD CONSTRAINT fk_loans_disbursement_tx
                FOREIGN KEY (disbursement_tx_id) REFERENCES transactions(id) ON DELETE SET NULL;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'ck_loans_direction' AND conrelid = 'loans'::regclass
            ) THEN
                ALTER TABLE loans
                ADD CONSTRAINT ck_loans_direction
                CHECK (direction IN ('borrowing', 'lending'));
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'ck_loans_counterparty_type' AND conrelid = 'loans'::regclass
            ) THEN
                ALTER TABLE loans
                ADD CONSTRAINT ck_loans_counterparty_type
                CHECK (counterparty_type IN ('person', 'bank', 'organization'));
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'ck_loans_interest_type' AND conrelid = 'loans'::regclass
            ) THEN
                ALTER TABLE loans
                ADD CONSTRAINT ck_loans_interest_type
                CHECK (interest_type IN ('none', 'reducing_balance', 'flat'));
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'ck_loans_positive_term' AND conrelid = 'loans'::regclass
            ) THEN
                ALTER TABLE loans
                ADD CONSTRAINT ck_loans_positive_term
                CHECK (term_months IS NULL OR term_months > 0);
            END IF;
        END $$;
        """
    )

    op.execute(
        """
        CREATE INDEX IF NOT EXISTS ix_loans_user_direction_status
        ON loans (user_id, direction, status);
        """
    )

    # ------------------------------------------------------------------
    # 2. Extend loan_payments table (idempotent)
    # ------------------------------------------------------------------
    op.execute("ALTER TABLE loan_payments ALTER COLUMN transaction_id DROP NOT NULL;")
    op.execute("ALTER TABLE loan_payments ADD COLUMN IF NOT EXISTS settlement_account_id UUID NULL;")
    op.execute("ALTER TABLE loan_payments ADD COLUMN IF NOT EXISTS principal_amount NUMERIC(18, 2) NOT NULL DEFAULT 0;")
    op.execute("ALTER TABLE loan_payments ADD COLUMN IF NOT EXISTS interest_amount NUMERIC(18, 2) NOT NULL DEFAULT 0;")
    op.execute("ALTER TABLE loan_payments ADD COLUMN IF NOT EXISTS interest_tx_id UUID NULL;")
    op.execute("ALTER TABLE loan_payments ADD COLUMN IF NOT EXISTS note TEXT NULL;")

    op.execute(
        """
        UPDATE loan_payments
        SET principal_amount = amount
        WHERE principal_amount = 0 AND interest_amount = 0 AND amount > 0;
        """
    )

    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'fk_loan_payments_settlement_account' AND conrelid = 'loan_payments'::regclass
            ) THEN
                ALTER TABLE loan_payments
                ADD CONSTRAINT fk_loan_payments_settlement_account
                FOREIGN KEY (settlement_account_id) REFERENCES accounts(id) ON DELETE RESTRICT;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'fk_loan_payments_interest_tx' AND conrelid = 'loan_payments'::regclass
            ) THEN
                ALTER TABLE loan_payments
                ADD CONSTRAINT fk_loan_payments_interest_tx
                FOREIGN KEY (interest_tx_id) REFERENCES transactions(id) ON DELETE SET NULL;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'ck_loan_payments_split_amounts' AND conrelid = 'loan_payments'::regclass
            ) THEN
                ALTER TABLE loan_payments
                ADD CONSTRAINT ck_loan_payments_split_amounts
                CHECK (
                    principal_amount >= 0
                    AND interest_amount >= 0
                    AND (principal_amount + interest_amount) = amount
                );
            END IF;
        END $$;
        """
    )

    # ------------------------------------------------------------------
    # 3. Seed system categories for loan interest expense & lending interest income
    # ------------------------------------------------------------------
    bind = op.get_bind()
    interest_cats = (
        ("expense", "LOAN_INTEREST", "Lãi vay", ("Lãi vay ngân hàng", "Lãi vay cá nhân")),
        ("income", "LOAN_INTEREST_INCOME", "Lãi cho vay", ("Lãi cho vay",)),
    )
    for kind, code, name, sub_names in interest_cats:
        cat_id = bind.execute(
            sa.text(
                """
                SELECT id FROM transaction_categories
                WHERE user_id IS NULL AND UPPER(code) = UPPER(:code) AND kind = :kind
                LIMIT 1
                """
            ),
            {"code": code, "kind": kind},
        ).scalar_one_or_none()
        if cat_id is None:
            cat_id = bind.execute(
                sa.text(
                    """
                    INSERT INTO transaction_categories (user_id, code, name, kind, is_active)
                    VALUES (NULL, :code, :name, :kind, TRUE)
                    RETURNING id
                    """
                ),
                {"code": code, "name": name, "kind": kind},
            ).scalar_one()
        for sub_name in sub_names:
            bind.execute(
                sa.text(
                    """
                    INSERT INTO transaction_subcategories (category_id, name, is_active)
                    SELECT :cat_id, CAST(:name AS varchar(100)), TRUE
                    WHERE NOT EXISTS (
                        SELECT 1 FROM transaction_subcategories
                        WHERE category_id = :cat_id AND name = :name
                    )
                    """
                ),
                {"cat_id": cat_id, "name": sub_name},
            )


def downgrade() -> None:
    op.execute("ALTER TABLE loan_payments DROP CONSTRAINT IF EXISTS ck_loan_payments_split_amounts;")
    op.execute("ALTER TABLE loan_payments DROP CONSTRAINT IF EXISTS fk_loan_payments_interest_tx;")
    op.execute("ALTER TABLE loan_payments DROP CONSTRAINT IF EXISTS fk_loan_payments_settlement_account;")
    op.execute("ALTER TABLE loan_payments DROP COLUMN IF EXISTS note;")
    op.execute("ALTER TABLE loan_payments DROP COLUMN IF EXISTS interest_tx_id;")
    op.execute("ALTER TABLE loan_payments DROP COLUMN IF EXISTS interest_amount;")
    op.execute("ALTER TABLE loan_payments DROP COLUMN IF EXISTS principal_amount;")
    op.execute("ALTER TABLE loan_payments DROP COLUMN IF EXISTS settlement_account_id;")

    op.execute("DROP INDEX IF EXISTS ix_loans_user_direction_status;")
    op.execute("ALTER TABLE loans DROP CONSTRAINT IF EXISTS ck_loans_positive_term;")
    op.execute("ALTER TABLE loans DROP CONSTRAINT IF EXISTS ck_loans_interest_type;")
    op.execute("ALTER TABLE loans DROP CONSTRAINT IF EXISTS ck_loans_counterparty_type;")
    op.execute("ALTER TABLE loans DROP CONSTRAINT IF EXISTS ck_loans_direction;")
    op.execute("ALTER TABLE loans DROP CONSTRAINT IF EXISTS fk_loans_disbursement_tx;")
    op.execute("ALTER TABLE loans DROP CONSTRAINT IF EXISTS fk_loans_currency_code;")
    op.execute("ALTER TABLE loans DROP COLUMN IF EXISTS updated_at;")
    op.execute("ALTER TABLE loans DROP COLUMN IF EXISTS note;")
    op.execute("ALTER TABLE loans DROP COLUMN IF EXISTS term_months;")
    op.execute("ALTER TABLE loans DROP COLUMN IF EXISTS interest_type;")
    op.execute("ALTER TABLE loans DROP COLUMN IF EXISTS disbursement_tx_id;")
    op.execute("ALTER TABLE loans DROP COLUMN IF EXISTS currency_code;")
    op.execute("ALTER TABLE loans DROP COLUMN IF EXISTS counterparty_type;")
    op.execute("ALTER TABLE loans DROP COLUMN IF EXISTS counterparty_name;")
    op.execute("ALTER TABLE loans DROP COLUMN IF EXISTS direction;")
