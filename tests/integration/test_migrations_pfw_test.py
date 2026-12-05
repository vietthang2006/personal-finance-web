from __future__ import annotations

from pathlib import Path

from alembic.config import Config as AlembicConfig
from alembic.script import ScriptDirectory
import pytest
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from app.core.database import Base
import app.models  # noqa: F401

pytestmark = [
    pytest.mark.integration,
    pytest.mark.backend,
    pytest.mark.requires_db,
    pytest.mark.pentest_09,
    pytest.mark.owasp_a02,
]

EXPECTED_TABLES = {
    "alembic_version",
    "users",
    "roles",
    "user_roles",
    "user_sessions",
    "password_reset_tokens",
    "currencies",
    "exchange_rates",
    "accounts",
    "account_balance_history",
    "transaction_categories",
    "transaction_subcategories",
    "tags",
    "transactions",
    "transaction_tags",
    "transaction_attachments",
    "transfers",
    "import_batches",
    "import_rows",
    "budgets",
    "budget_categories",
    "budget_alert_events",
    "recurring_transactions",
    "savings_goals",
    "goal_contributions",
    "loans",
    "loan_payments",
    "credit_card_statements",
    "notifications",
    "support_tickets",
    "ticket_replies",
    "audit_logs",
}


def test_m4_02_alembic_head_and_all_tables_exist_in_pfw_test(db_session: Session) -> None:
    """M4-02: Verify clean `pfw_test` DB is migrated to current Alembic head and covers all ORM tables."""
    backend_dir = Path(__file__).resolve().parents[2] / "backend"
    cfg = AlembicConfig(str(backend_dir / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    expected_head = ScriptDirectory.from_config(cfg).get_current_head()

    version = db_session.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    assert version == expected_head

    has_btree_gist = db_session.execute(
        text("SELECT 1 FROM pg_extension WHERE extname = 'btree_gist'")
    ).scalar_one_or_none()
    assert has_btree_gist == 1

    inspector = inspect(db_session.bind)
    actual_tables = set(inspector.get_table_names(schema="public"))
    missing_expected = EXPECTED_TABLES - actual_tables
    assert not missing_expected, f"Missing expected tables in pfw_test: {sorted(missing_expected)}"
    missing_orm = set(Base.metadata.tables.keys()) - actual_tables
    assert not missing_orm, f"Missing SQLAlchemy metadata tables in pfw_test: {sorted(missing_orm)}"


def test_m4_02_seed_roles_currencies_and_system_categories_present(db_session: Session) -> None:
    """M4-02: Verify baseline roles, currencies, and system categories/subcategories are seeded."""
    role_codes = set(db_session.execute(text("SELECT code FROM roles")).scalars().all())
    assert {"user", "admin"}.issubset(role_codes)

    currency_codes = set(db_session.execute(text("SELECT code FROM currencies")).scalars().all())
    assert {"VND", "USD", "EUR", "GBP"}.issubset(currency_codes)

    sys_cat_count = db_session.execute(
        text("SELECT count(*) FROM transaction_categories WHERE user_id IS NULL")
    ).scalar_one()
    assert sys_cat_count >= 14

    sys_sub_count = db_session.execute(
        text("SELECT count(*) FROM transaction_subcategories WHERE user_id IS NULL")
    ).scalar_one()
    assert sys_sub_count >= 20


def test_m4_02_critical_security_and_integrity_indexes_exist(db_session: Session) -> None:
    """M4-02: Verify migration 0012 partial unique indexes and core integrity constraints exist."""
    indexes = set(
        db_session.execute(
            text(
                "SELECT indexname FROM pg_indexes WHERE schemaname = 'public'"
            )
        )
        .scalars()
        .all()
    )
    assert "uq_subcategories_system_name" in indexes
    assert "uq_subcategories_user_name" in indexes
    assert "uq_transaction_categories_system_code_kind" in indexes
    assert "uq_transaction_categories_user_code_kind" in indexes
