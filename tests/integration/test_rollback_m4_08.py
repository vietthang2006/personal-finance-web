from __future__ import annotations

from datetime import date
from decimal import Decimal
from uuid import UUID

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.account import Account
from app.models.goal import GoalContribution, SavingsGoal
from app.models.import_batch import ImportBatch
from app.models.transaction import Transaction, Transfer
from tests.helpers import api_create_account, api_create_goal

pytestmark = [
    pytest.mark.integration,
    pytest.mark.backend,
    pytest.mark.requires_db,
    pytest.mark.rollback,
    pytest.mark.pentest_12,
    pytest.mark.pentest_16,
    pytest.mark.owasp_a08,
    pytest.mark.owasp_a10,
]


def test_m4_08_transaction_insufficient_funds_and_duplicate_dedup_rollback_cleanly(
    api_client: TestClient,
    db_session: Session,
    three_role_actors: dict[str, dict],
) -> None:
    """
    M4-08: Failed transactions (insufficient balance and post-debit IntegrityError on duplicate dedup_hash)
    must roll back completely so `accounts.current_balance` and `transactions` row count stay untouched.
    """
    headers = three_role_actors["user_a"]["headers"]
    user_id = three_role_actors["user_a"]["user"].id

    acc = api_create_account(
        api_client, headers, name="Rollback Wallet", opening_balance="100000.00"
    )
    acc_id = UUID(acc["id"])

    # 1. Insufficient balance attempt (150k > 100k)
    over_resp = api_client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "account_id": acc["id"],
            "kind": "expense",
            "amount": "150000.00",
            "transaction_date": date.today().isoformat(),
        },
    )
    assert over_resp.status_code == 409

    db_session.expire_all()
    assert db_session.get(Account, acc_id).current_balance == Decimal("100000.00")
    assert db_session.scalar(select(func.count(Transaction.id)).where(Transaction.user_id == user_id)) == 0

    # 2. Create 1 valid transaction with dedup_hash, then replay same dedup_hash so IntegrityError occurs AFTER balance debit
    dedup_hash = "a" * 64
    ok_resp = api_client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "account_id": acc["id"],
            "kind": "expense",
            "amount": "30000.00",
            "transaction_date": date.today().isoformat(),
            "dedup_hash": dedup_hash,
        },
    )
    assert ok_resp.status_code == 201

    dup_resp = api_client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "account_id": acc["id"],
            "kind": "expense",
            "amount": "30000.00",
            "transaction_date": date.today().isoformat(),
            "dedup_hash": dedup_hash,
        },
    )
    assert dup_resp.status_code == 409

    db_session.expire_all()
    assert db_session.get(Account, acc_id).current_balance == Decimal("70000.00")
    assert db_session.scalar(select(func.count(Transaction.id)).where(Transaction.user_id == user_id)) == 1


def test_m4_08_transfer_rollback_leaves_both_accounts_and_transfers_clean(
    api_client: TestClient,
    db_session: Session,
    three_role_actors: dict[str, dict],
) -> None:
    """M4-08: Transfer exceeding source balance leaves source/destination balances and transfers table untouched."""
    headers = three_role_actors["user_a"]["headers"]
    user_id = three_role_actors["user_a"]["user"].id

    src = api_create_account(
        api_client, headers, name="Src Rollback", kind="cash", opening_balance="50000.00"
    )
    dst = api_create_account(
        api_client, headers, name="Dst Rollback", kind="bank", opening_balance="20000.00"
    )

    resp = api_client.post(
        "/api/v1/transfers",
        headers=headers,
        json={
            "from_account_id": src["id"],
            "to_account_id": dst["id"],
            "amount": "80000.00",
            "transaction_date": date.today().isoformat(),
        },
    )
    assert resp.status_code == 422

    db_session.expire_all()
    assert db_session.get(Account, UUID(src["id"])).current_balance == Decimal("50000.00")
    assert db_session.get(Account, UUID(dst["id"])).current_balance == Decimal("20000.00")
    assert db_session.scalar(select(func.count(Transfer.id)).where(Transfer.user_id == user_id)) == 0


def test_m4_08_goal_contribution_rollback_when_balance_insufficient_or_over_target(
    api_client: TestClient,
    db_session: Session,
    three_role_actors: dict[str, dict],
) -> None:
    """
    M4-08: Failed goal contribution (both insufficient funds and over-target with sufficient funds)
    must roll back `savings_goals`, `accounts`, `transactions`, and `goal_contributions`.
    """
    headers = three_role_actors["user_a"]["headers"]
    user_id = three_role_actors["user_a"]["user"].id

    low_acc = api_create_account(
        api_client, headers, name="Goal Low Src", opening_balance="40000.00"
    )
    rich_acc = api_create_account(
        api_client, headers, name="Goal Rich Src", kind="bank", opening_balance="200000.00"
    )
    goal = api_create_goal(api_client, headers, name="Goal Rollback", target_amount="100000.00")

    # 1. Insufficient balance attempt (80k <= target 100k, > balance 40k)
    r_insuff = api_client.post(
        f"/api/v1/goals/{goal['id']}/contributions",
        headers=headers,
        json={"account_id": low_acc["id"], "amount": "80000.00"},
    )
    assert r_insuff.status_code == 422

    # 2. True over-target attempt (120k <= rich balance 200k, > target 100k)
    r_over = api_client.post(
        f"/api/v1/goals/{goal['id']}/contributions",
        headers=headers,
        json={"account_id": rich_acc["id"], "amount": "120000.00"},
    )
    assert r_over.status_code == 422

    db_session.expire_all()
    assert db_session.get(Account, UUID(low_acc["id"])).current_balance == Decimal("40000.00")
    assert db_session.get(Account, UUID(rich_acc["id"])).current_balance == Decimal("200000.00")
    assert db_session.get(SavingsGoal, UUID(goal["id"])).current_amount == Decimal("0.00")
    assert db_session.scalar(select(func.count(Transaction.id)).where(Transaction.user_id == user_id)) == 0
    assert db_session.scalar(select(func.count(GoalContribution.id)).where(GoalContribution.goal_id == UUID(goal["id"]))) == 0


def test_m4_08_import_confirm_rollback_when_account_balance_drops_before_confirm(
    api_client: TestClient,
    db_session: Session,
    three_role_actors: dict[str, dict],
) -> None:
    """
    M4-08: Confirming a staged import whose net expense exceeds current account balance
    must return 409 and leave batch status unchanged, balance untouched, and 0 imported transactions.
    """
    headers = three_role_actors["user_a"]["headers"]
    user_id = three_role_actors["user_a"]["user"].id

    acc = api_create_account(
        api_client, headers, name="Import Rollback", opening_balance="20000.00"
    )

    csv_bytes = (
        b"transaction_date,kind,amount,description\n"
        b"2026-10-01,expense,50000,Too expensive row\n"
    )
    preview = api_client.post(
        "/api/v1/imports/preview",
        headers=headers,
        data={"account_id": acc["id"]},
        files={"file": ("rollback.csv", csv_bytes, "text/csv")},
    )
    assert preview.status_code == 201
    initial_status = preview.json()["status"]
    batch_id = preview.json()["id"]

    confirm = api_client.post(
        f"/api/v1/imports/batches/{batch_id}/confirm",
        headers=headers,
        json={"category_choices": []},
    )
    assert confirm.status_code == 409

    db_session.expire_all()
    assert db_session.get(Account, UUID(acc["id"])).current_balance == Decimal("20000.00")
    assert db_session.get(ImportBatch, UUID(batch_id)).status == initial_status
    assert db_session.scalar(select(func.count(Transaction.id)).where(Transaction.user_id == user_id)) == 0
