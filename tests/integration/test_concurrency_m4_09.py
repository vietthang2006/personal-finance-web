from __future__ import annotations

from collections.abc import Callable
from datetime import date, timedelta
from decimal import Decimal
import threading

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.errors import AppError
from app.models.account import Account
from app.models.goal import GoalContribution, SavingsGoal
from app.models.transaction import Transaction, Transfer
from app.repositories import (
    AccountBalanceHistoryRepository,
    AccountRepository,
    AuditLogRepository,
    CategoryRepository,
    CurrencyRepository,
    GoalRepository,
    NotificationRepository,
    TagRepository,
    TransactionRepository,
    TransferRepository,
)
from app.schemas.goal import GoalContributionCreate
from app.schemas.transaction import TransactionCreate
from app.schemas.transfer import TransferCreate
from app.services.goal_service import GoalService
from app.services.transaction_service import AccountInsufficientFundsError, TransactionService
from app.services.transfer_service import TransferService, TransferValidationError
from tests.helpers import create_user_with_token, future_goal_deadline

pytestmark = [
    pytest.mark.integration,
    pytest.mark.backend,
    pytest.mark.requires_db,
    pytest.mark.concurrency,
    pytest.mark.pentest_12,
    pytest.mark.owasp_a06,
]


def _run_barrier_workers(
    num_threads: int,
    worker_fn: Callable[[int, threading.Barrier], dict],
) -> list[dict]:
    """Executes synchronized workers behind a timeout Barrier and guarantees all finish without hangs."""
    barrier = threading.Barrier(num_threads, timeout=10)
    results: list[dict] = []
    lock = threading.Lock()

    def _runner(idx: int) -> None:
        try:
            outcome = worker_fn(idx, barrier)
        except Exception as exc:  # pragma: no cover - captured below
            barrier.abort()
            outcome = {"status": "fatal", "error": repr(exc)}
        with lock:
            results.append(outcome)

    threads = [threading.Thread(target=_runner, args=(i,)) for i in range(num_threads)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=20)
        assert not thread.is_alive(), f"Concurrency worker {thread.name} hung past 20s timeout"

    assert len(results) == num_threads, f"Expected {num_threads} worker outcomes, got {len(results)}"
    fatal = [r for r in results if r.get("status") == "fatal"]
    assert not fatal, f"Unexpected fatal worker errors: {fatal}"
    return results


def test_m4_09_concurrent_account_withdrawals_prevent_negative_balance(db_session: Session) -> None:
    """
    M4-09 (C1 on real PostgreSQL pfw_test):
    Account has 100,000 VND. 5 parallel threads synchronized by threading.Barrier(5)
    each withdraw 40,000 VND. Exactly 2 succeed (80,000), 3 fail cleanly, balance = 20,000.00.
    """
    user, _, _ = create_user_with_token(
        db_session, email="c1_pg@example.com", username="c1_pg_user"
    )
    account = Account(
        user_id=user.id,
        name="C1 PG Wallet",
        kind="cash",
        currency_code="VND",
        opening_balance=Decimal("100000.00"),
        current_balance=Decimal("100000.00"),
        allow_negative=False,
    )
    db_session.add(account)
    db_session.commit()
    db_session.refresh(account)
    account_id = account.id
    user_id = user.id

    def worker(idx: int, barrier: threading.Barrier) -> dict:
        with SessionLocal() as thread_db:
            service = TransactionService(
                db=thread_db,
                transaction_repo=TransactionRepository(thread_db),
                account_repo=AccountRepository(thread_db),
                category_repo=CategoryRepository(thread_db),
                tag_repo=TagRepository(thread_db),
                history_repo=AccountBalanceHistoryRepository(thread_db),
                audit_repo=AuditLogRepository(thread_db),
            )
            barrier.wait()
            payload = TransactionCreate(
                account_id=account_id,
                kind="expense",
                amount=Decimal("40000.00"),
                transaction_date=date.today(),
                description=f"Concurrent withdrawal {idx}",
            )
            try:
                tx = service.create_transaction(user_id, payload)
                return {"status": "success", "tx_id": str(tx.id)}
            except AccountInsufficientFundsError as exc:
                thread_db.rollback()
                return {"status": "rejected", "error": str(exc)}

    results = _run_barrier_workers(5, worker)
    assert len([r for r in results if r["status"] == "success"]) == 2
    assert len([r for r in results if r["status"] == "rejected"]) == 3

    db_session.expire_all()
    refreshed_account = db_session.get(Account, account_id)
    assert refreshed_account.current_balance == Decimal("20000.00")
    tx_count = db_session.scalar(select(func.count(Transaction.id)).where(Transaction.account_id == account_id))
    assert tx_count == 2


def test_m4_09_concurrent_goal_contributions_hit_target_without_over_credit(db_session: Session) -> None:
    """
    M4-09 (C2/C7 on real PostgreSQL pfw_test):
    Goal target 100,000 (current 10,000), Account balance 200,000.
    5 threads behind Barrier(5) contribute 30,000 each -> exactly 3 succeed, 2 rejected,
    goal reaches 100,000 ('achieved') and account balance becomes 110,000.00.
    """
    user, _, _ = create_user_with_token(
        db_session, email="c2_pg@example.com", username="c2_pg_user"
    )
    account = Account(
        user_id=user.id,
        name="C2 PG Wallet",
        kind="cash",
        currency_code="VND",
        opening_balance=Decimal("200000.00"),
        current_balance=Decimal("200000.00"),
        allow_negative=False,
    )
    goal = SavingsGoal(
        user_id=user.id,
        name="C2 PG Goal",
        target_amount=Decimal("100000.00"),
        current_amount=Decimal("10000.00"),
        status="active",
        deadline=date.fromisoformat(future_goal_deadline()),
    )
    db_session.add_all([account, goal])
    db_session.commit()
    db_session.refresh(account)
    db_session.refresh(goal)

    account_id, goal_id, user_id = account.id, goal.id, user.id
    user_cls = type(user)

    def worker(_idx: int, barrier: threading.Barrier) -> dict:
        with SessionLocal() as thread_db:
            thread_user = thread_db.get(user_cls, user_id)
            assert thread_user is not None
            service = GoalService(
                db=thread_db,
                goal_repo=GoalRepository(thread_db),
                account_repo=AccountRepository(thread_db),
                category_repo=CategoryRepository(thread_db),
                transaction_repo=TransactionRepository(thread_db),
                notification_repo=NotificationRepository(thread_db),
                audit_repo=AuditLogRepository(thread_db),
                budget_service=None,
            )
            barrier.wait()
            try:
                service.contribute(
                    thread_user,
                    goal_id,
                    GoalContributionCreate(account_id=account_id, amount=Decimal("30000.00")),
                )
                return {"status": "success"}
            except AppError as exc:
                thread_db.rollback()
                return {"status": "error", "code": exc.code}

    results = _run_barrier_workers(5, worker)
    assert len([r for r in results if r["status"] == "success"]) == 3
    assert len([r for r in results if r["status"] == "error"]) == 2

    db_session.expire_all()
    refreshed_goal = db_session.get(SavingsGoal, goal_id)
    refreshed_acc = db_session.get(Account, account_id)
    assert refreshed_goal.current_amount == Decimal("100000.00")
    assert refreshed_goal.status == "achieved"
    assert refreshed_acc.current_balance == Decimal("110000.00")
    contrib_count = db_session.scalar(select(func.count(GoalContribution.id)).where(GoalContribution.goal_id == goal_id))
    assert contrib_count == 3


def test_m4_09_concurrent_bidirectional_transfers_avoid_deadlock_and_conserve_total(
    db_session: Session,
) -> None:
    """
    M4-09 (C6 on real PostgreSQL pfw_test):
    6 threads behind Barrier(6) perform opposite transfers (A->B and B->A of 10,000 VND)
    simultaneously. Ascending UUID row-locking must prevent PostgreSQL deadlocks and conserve 1,000,000 VND.
    """
    user, _, _ = create_user_with_token(
        db_session, email="c6_pg@example.com", username="c6_pg_user"
    )
    acc_a = Account(
        user_id=user.id,
        name="C6 Acc A",
        kind="cash",
        currency_code="VND",
        opening_balance=Decimal("500000.00"),
        current_balance=Decimal("500000.00"),
        allow_negative=False,
    )
    acc_b = Account(
        user_id=user.id,
        name="C6 Acc B",
        kind="bank",
        currency_code="VND",
        opening_balance=Decimal("500000.00"),
        current_balance=Decimal("500000.00"),
        allow_negative=False,
    )
    db_session.add_all([acc_a, acc_b])
    db_session.commit()
    db_session.refresh(acc_a)
    db_session.refresh(acc_b)

    acc_a_id, acc_b_id, user_id = acc_a.id, acc_b.id, user.id

    def worker(idx: int, barrier: threading.Barrier) -> dict:
        from_id, to_id = (acc_a_id, acc_b_id) if idx % 2 == 0 else (acc_b_id, acc_a_id)
        with SessionLocal() as thread_db:
            service = TransferService(
                db=thread_db,
                transfer_repo=TransferRepository(thread_db),
                account_repo=AccountRepository(thread_db),
                history_repo=AccountBalanceHistoryRepository(thread_db),
                audit_repo=AuditLogRepository(thread_db),
                currency_repo=CurrencyRepository(thread_db),
            )
            barrier.wait()
            try:
                service.create_transfer(
                    user_id,
                    TransferCreate(
                        from_account_id=from_id,
                        to_account_id=to_id,
                        amount=Decimal("10000.00"),
                        transaction_date=date.today(),
                        description=f"Cross transfer {idx}",
                    ),
                )
                return {"status": "success"}
            except TransferValidationError as exc:
                thread_db.rollback()
                return {"status": "rejected", "error": str(exc)}

    results = _run_barrier_workers(6, worker)
    assert len([r for r in results if r["status"] == "success"]) == 6

    db_session.expire_all()
    final_a = db_session.get(Account, acc_a_id).current_balance
    final_b = db_session.get(Account, acc_b_id).current_balance
    assert final_a + final_b == Decimal("1000000.00")
    assert final_a == Decimal("500000.00")
    assert final_b == Decimal("500000.00")
    transfer_count = db_session.scalar(select(func.count(Transfer.id)).where(Transfer.user_id == user_id))
    assert transfer_count == 6
