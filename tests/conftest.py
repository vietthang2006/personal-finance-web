from __future__ import annotations

from collections.abc import Generator
from contextlib import contextmanager
import os
from pathlib import Path
import shutil
import sys
import tempfile
from typing import Any

from alembic import command as alembic_command
from alembic.config import Config as AlembicConfig
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

TEST_DB_NAME = "pfw_test"


def _read_backend_env_database_url() -> str | None:
    env_file = BACKEND_DIR / ".env"
    if not env_file.exists():
        return None
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        if key.strip().upper() == "DATABASE_URL":
            cleaned = value.strip()
            if (cleaned.startswith('"') and '"' in cleaned[1:]) or (
                cleaned.startswith("'") and "'" in cleaned[1:]
            ):
                quote = cleaned[0]
                return cleaned[1 : cleaned.index(quote, 1)]
            return cleaned.split(" #", 1)[0].strip().strip('"').strip("'")
    return None


def resolve_test_database_url() -> str:
    explicit = os.environ.get("TEST_DATABASE_URL")
    if explicit:
        return explicit

    base_url = _read_backend_env_database_url() or (
        "postgresql+psycopg://postgres:postgres@localhost:5432/personal_finance_db"
    )
    parsed = make_url(base_url)
    return parsed.set(database=TEST_DB_NAME).render_as_string(hide_password=False)


TEST_DATABASE_URL = resolve_test_database_url()
# Enforce isolated test database and deterministic security settings BEFORE importing engine/app.*
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ.setdefault("SECRET_KEY", "qa-automation-test-secret-key-at-least-32-chars-long")
os.environ["DEBUG"] = "false"
os.environ["SMTP_ENABLED"] = "false"
os.environ["RATE_LIMIT_ENABLED"] = "true"

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.api.deps import get_attachment_service, get_db  # noqa: E402
from app.core.database import Base, SessionLocal, engine  # noqa: E402
from app.core.rate_limit import rate_limiter  # noqa: E402
from app.main import app as fastapi_app  # noqa: E402
import app.models  # noqa: E402, F401
from app.repositories import AttachmentRepository, TransactionRepository  # noqa: E402
from app.services.attachment_service import AttachmentService  # noqa: E402
from tests.helpers import create_user_with_token  # noqa: E402
from tests.reporting import RESULT_DIR, TestResultCollector  # noqa: E402

_RESULT_COLLECTOR_KEY = "_pfw_result_collector"

IMMUTABLE_SEED_TABLES = frozenset({"alembic_version", "currencies", "roles"})
USER_SCOPED_SEED_TABLES = frozenset({"transaction_categories", "transaction_subcategories"})


def _create_pfw_test_database_if_missing(db_url: str) -> None:
    parsed = make_url(db_url)
    target_db = parsed.database
    admin_url = parsed.set(database="postgres").render_as_string(hide_password=False)
    admin_engine = create_engine(admin_url, isolation_level="AUTOCOMMIT", pool_pre_ping=True)
    try:
        with admin_engine.connect() as conn:
            exists = conn.execute(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": target_db},
            ).scalar_one_or_none()
            if exists is None:
                safe_ident = target_db.replace('"', '""')
                conn.execute(text(f'CREATE DATABASE "{safe_ident}"'))
    finally:
        admin_engine.dispose()


def _reset_public_schema(db_url: str) -> None:
    reset_engine = create_engine(db_url, isolation_level="AUTOCOMMIT", pool_pre_ping=True)
    try:
        with reset_engine.connect() as conn:
            conn.execute(text("DROP SCHEMA IF EXISTS public CASCADE"))
            conn.execute(text("CREATE SCHEMA public"))
    finally:
        reset_engine.dispose()


@contextmanager
def _pushd(path: Path) -> Generator[None, None, None]:
    prev = Path.cwd()
    os.chdir(path)
    try:
        yield
    finally:
        os.chdir(prev)


def run_alembic_upgrade_head(db_url: str) -> None:
    cfg = AlembicConfig(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    cfg.set_main_option("prepend_sys_path", str(BACKEND_DIR))
    cfg.set_main_option("sqlalchemy.url", db_url.replace("%", "%%"))
    with _pushd(BACKEND_DIR):
        alembic_command.upgrade(cfg, "head")


def clean_user_data_tables(session: Session) -> None:
    """Deletes all user-created rows in reverse FK order while preserving system seed data."""
    session.rollback()
    session.execute(text("DELETE FROM goal_contributions"))
    session.execute(text("DELETE FROM loan_payments"))
    session.execute(text("UPDATE transactions SET source = 'manual' WHERE source IN ('goal', 'loan')"))
    for table in reversed(Base.metadata.sorted_tables):
        if table.name in IMMUTABLE_SEED_TABLES:
            continue
        if table.name in USER_SCOPED_SEED_TABLES:
            session.execute(text(f'DELETE FROM "{table.name}" WHERE user_id IS NOT NULL'))
        else:
            session.execute(text(f'DELETE FROM "{table.name}"'))
    session.commit()


@pytest.fixture(autouse=True)
def _isolate_in_memory_singletons() -> Generator[None, None, None]:
    rate_limiter.reset()
    prev_overrides = dict(fastapi_app.dependency_overrides)
    yield
    rate_limiter.reset()
    fastapi_app.dependency_overrides.clear()
    fastapi_app.dependency_overrides.update(prev_overrides)


@pytest.fixture(scope="session")
def pfw_test_ready() -> Generator[str, None, None]:
    """
    M4-02: Creates a clean `pfw_test` database and runs all backend Alembic migrations
    (`0001` -> `head`) once per test session.
    """
    assert make_url(TEST_DATABASE_URL).database == TEST_DB_NAME, (
        f"Refusing to run DB tests against non-test database: {TEST_DATABASE_URL}"
    )
    _create_pfw_test_database_if_missing(TEST_DATABASE_URL)
    _reset_public_schema(TEST_DATABASE_URL)
    run_alembic_upgrade_head(TEST_DATABASE_URL)
    yield TEST_DATABASE_URL
    engine.dispose()


@pytest.fixture
def db_session(pfw_test_ready: str) -> Generator[Session, None, None]:
    with SessionLocal() as session:
        clean_user_data_tables(session)
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
        with SessionLocal() as cleanup:
            clean_user_data_tables(cleanup)


@pytest.fixture
def test_upload_dir() -> Generator[Path, None, None]:
    tmp = Path(tempfile.mkdtemp(prefix="pfw_test_uploads_"))
    try:
        yield tmp
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


@pytest.fixture
def stateless_client() -> Generator[TestClient, None, None]:
    """Lightweight FastAPI client without database dependency for DB-free endpoint checks."""
    with TestClient(
        fastapi_app,
        raise_server_exceptions=False,
        client=("127.0.0.1", 50000),
    ) as client:
        yield client


@pytest.fixture
def api_client(
    db_session: Session,
    test_upload_dir: Path,
) -> Generator[TestClient, None, None]:
    def _override_attachment_service() -> AttachmentService:
        return AttachmentService(
            db=db_session,
            attachment_repo=AttachmentRepository(db_session),
            transaction_repo=TransactionRepository(db_session),
            storage_dir=test_upload_dir,
        )

    def _override_get_db() -> Generator[Session, None, None]:
        try:
            yield db_session
        except Exception:
            db_session.rollback()
            raise

    fastapi_app.dependency_overrides[get_db] = _override_get_db
    fastapi_app.dependency_overrides[get_attachment_service] = _override_attachment_service

    with TestClient(
        fastapi_app,
        raise_server_exceptions=False,
        client=("127.0.0.1", 50000),
    ) as client:
        yield client


@pytest.fixture
def three_role_actors(db_session: Session) -> dict[str, dict]:
    """
    M4-07 fixture providing User A (standard), User B (cross-tenant standard),
    and Admin (privileged), each with live DB user records and Bearer headers.
    """
    user_a, token_a, headers_a = create_user_with_token(
        db_session,
        email="user_a@example.com",
        username="user_a_tester",
        role_code="user",
    )
    user_b, token_b, headers_b = create_user_with_token(
        db_session,
        email="user_b@example.com",
        username="user_b_tester",
        role_code="user",
    )
    admin, token_admin, headers_admin = create_user_with_token(
        db_session,
        email="admin@example.com",
        username="admin_tester",
        role_code="admin",
    )
    return {
        "anon": {"user": None, "token": None, "headers": {}},
        "user_a": {"user": user_a, "token": token_a, "headers": headers_a},
        "user_b": {"user": user_b, "token": token_b, "headers": headers_b},
        "admin": {"user": admin, "token": token_admin, "headers": headers_admin},
    }


def _get_collector(config: pytest.Config) -> TestResultCollector | None:
    return getattr(config, _RESULT_COLLECTOR_KEY, None)


@pytest.hookimpl(tryfirst=True)
def pytest_configure(config: pytest.Config) -> None:
    global _ACTIVE_COLLECTOR
    RESULT_DIR.mkdir(parents=True, exist_ok=True)
    collector = TestResultCollector(db_url=TEST_DATABASE_URL)
    setattr(config, _RESULT_COLLECTOR_KEY, collector)
    _ACTIVE_COLLECTOR = collector


@pytest.hookimpl(trylast=True)
def pytest_collection_modifyitems(config: pytest.Config, items: list[pytest.Item]) -> None:
    collector = _get_collector(config)
    if collector is not None:
        collector.on_items_collected(items)


def pytest_deselected(items: list[pytest.Item]) -> None:
    if not items:
        return
    collector = _get_collector(items[0].config)
    if collector is not None:
        collector.on_deselected(items)


def pytest_runtest_logstart(nodeid: str, location: tuple[str, int | None, str]) -> None:
    # Stored via active session config in pytest_sessionstart if available
    if _ACTIVE_COLLECTOR is not None:
        _ACTIVE_COLLECTOR.on_logstart(nodeid, location)


def pytest_runtest_logreport(report: pytest.TestReport) -> None:
    if _ACTIVE_COLLECTOR is not None:
        _ACTIVE_COLLECTOR.on_logreport(report)


def pytest_runtest_logfinish(nodeid: str, location: tuple[str, int | None, str]) -> None:
    if _ACTIVE_COLLECTOR is not None:
        _ACTIVE_COLLECTOR.on_logfinish(nodeid, location)


def pytest_warning_recorded(
    warning_message: object,
    when: str,
    nodeid: str,
    location: tuple[str, int, str] | None,
) -> None:
    if _ACTIVE_COLLECTOR is not None:
        _ACTIVE_COLLECTOR.warnings_count += 1


_ACTIVE_COLLECTOR: TestResultCollector | None = None


def pytest_sessionstart(session: pytest.Session) -> None:
    global _ACTIVE_COLLECTOR
    _ACTIVE_COLLECTOR = _get_collector(session.config)


def pytest_sessionfinish(session: pytest.Session, exitstatus: int) -> None:
    global _ACTIVE_COLLECTOR
    collector = _get_collector(session.config)
    if collector is not None and not getattr(session.config.option, "collectonly", False):
        collector.finalize_and_write(session, exitstatus)
    _ACTIVE_COLLECTOR = None


def pytest_terminal_summary(terminalreporter: Any, exitstatus: int, config: pytest.Config) -> None:
    collector = _get_collector(config)
    if collector is None or not collector.generated_files:
        return
    terminalreporter.write_sep("-", "Test Result Reports (tests/result/)")
    for path in collector.generated_files:
        terminalreporter.write_line(f"Generated: {path}")
