from __future__ import annotations

from datetime import date
from decimal import Decimal
from unittest.mock import patch
from uuid import UUID

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.account import Account
from app.models.budget import Budget
from app.models.goal import SavingsGoal
from app.models.transaction import Tag, Transaction, TransactionCategory, Transfer
from tests.helpers import api_create_account, future_goal_deadline

pytestmark = [
    pytest.mark.integration,
    pytest.mark.backend,
    pytest.mark.requires_db,
    pytest.mark.authz,
    pytest.mark.pentest_02,
    pytest.mark.pentest_03,
    pytest.mark.pentest_04,
    pytest.mark.pentest_13,
    pytest.mark.owasp_a01,
    pytest.mark.owasp_a07,
]

VALID_PNG_BYTES = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"
VALID_CSV_BYTES = b"transaction_date,kind,amount,description\n2026-10-01,expense,50000,Seed Statement\n"


def _seed_user_a_domain_bundle(client: TestClient, db: Session, headers_a: dict[str, str]) -> dict:
    """Creates a realistic full resource graph owned by User A via API."""
    sys_exp_cat = db.execute(
        text(
            "SELECT id FROM transaction_categories WHERE user_id IS NULL AND kind = 'expense' ORDER BY id LIMIT 1"
        )
    ).scalar_one()
    sys_sub = db.execute(
        text(
            "SELECT id, category_id FROM transaction_subcategories WHERE user_id IS NULL ORDER BY id LIMIT 1"
        )
    ).first()
    assert sys_sub is not None

    acc1_resp = client.post(
        "/api/v1/accounts",
        headers=headers_a,
        json={"name": "UserA Main Wallet", "kind": "cash", "currency_code": "VND", "opening_balance": "1000000.00"},
    )
    assert acc1_resp.status_code == 201, acc1_resp.text
    acc1 = acc1_resp.json()

    acc2_resp = client.post(
        "/api/v1/accounts",
        headers=headers_a,
        json={"name": "UserA Backup Wallet", "kind": "bank", "currency_code": "VND", "opening_balance": "500000.00"},
    )
    assert acc2_resp.status_code == 201, acc2_resp.text
    acc2 = acc2_resp.json()

    cat_resp = client.post(
        "/api/v1/categories",
        headers=headers_a,
        json={"code": "usera_custom_exp", "name": "UserA Custom Exp", "kind": "expense"},
    )
    assert cat_resp.status_code == 201, cat_resp.text
    user_cat = cat_resp.json()

    sub_resp = client.post(
        f"/api/v1/categories/{sys_exp_cat}/subcategories",
        headers=headers_a,
        json={"name": "UserA Private Sub"},
    )
    assert sub_resp.status_code == 201, sub_resp.text
    user_sub = sub_resp.json()

    tag_resp = client.post(
        "/api/v1/tags",
        headers=headers_a,
        json={"name": "usera-tag", "color": "#112233"},
    )
    assert tag_resp.status_code == 201, tag_resp.text
    tag = tag_resp.json()

    tx_resp = client.post(
        "/api/v1/transactions",
        headers=headers_a,
        json={
            "account_id": acc1["id"],
            "kind": "expense",
            "category_id": sys_exp_cat,
            "subcategory_id": user_sub["id"],
            "amount": "50000.00",
            "transaction_date": date.today().isoformat(),
            "description": "UserA secret expense",
            "tag_ids": [tag["id"]],
        },
    )
    assert tx_resp.status_code == 201, tx_resp.text
    tx = tx_resp.json()

    att_resp = client.post(
        f"/api/v1/transactions/{tx['id']}/attachments",
        headers=headers_a,
        files={"file": ("receipt.png", VALID_PNG_BYTES, "image/png")},
    )
    assert att_resp.status_code == 201, att_resp.text
    attachment = att_resp.json()

    tr_resp = client.post(
        "/api/v1/transfers",
        headers=headers_a,
        json={
            "from_account_id": acc1["id"],
            "to_account_id": acc2["id"],
            "amount": "20000.00",
            "transaction_date": date.today().isoformat(),
            "description": "UserA internal transfer",
        },
    )
    assert tr_resp.status_code == 201, tr_resp.text
    transfer = tr_resp.json()

    budget_resp = client.post(
        "/api/v1/budgets",
        headers=headers_a,
        json={
            "name": "UserA Budget",
            "period_type": "monthly",
            "start_date": "2026-10-01",
            "end_date": "2026-10-31",
            "total_limit": "500000.00",
            "categories": [{"category_id": sys_exp_cat, "limit_amount": "300000.00", "warn_percent": 80}],
        },
    )
    assert budget_resp.status_code == 201, budget_resp.text
    budget = budget_resp.json()

    goal_resp = client.post(
        "/api/v1/goals",
        headers=headers_a,
        json={"name": "UserA Goal", "target_amount": "400000.00", "deadline": future_goal_deadline()},
    )
    assert goal_resp.status_code == 201, goal_resp.text
    goal = goal_resp.json()

    imp_resp = client.post(
        "/api/v1/imports/preview",
        headers=headers_a,
        data={"account_id": acc1["id"]},
        files={"file": ("statement.csv", VALID_CSV_BYTES, "text/csv")},
    )
    assert imp_resp.status_code == 201, imp_resp.text
    batch = imp_resp.json()

    return {
        "sys_exp_cat_id": sys_exp_cat,
        "sys_sub_id": sys_sub.id,
        "sys_sub_cat_id": sys_sub.category_id,
        "acc1": acc1,
        "acc2": acc2,
        "user_cat": user_cat,
        "user_sub": user_sub,
        "tag": tag,
        "tx": tx,
        "attachment": attachment,
        "transfer": transfer,
        "budget": budget,
        "goal": goal,
        "batch": batch,
    }


def test_m4_07_anonymous_requests_rejected_401_across_all_protected_endpoints(
    api_client: TestClient,
    db_session: Session,
    three_role_actors: dict[str, dict],
) -> None:
    """M4-07 (Role 1: Anonymous): Every protected /api/v1/* endpoint must return 401 without Bearer token."""
    bundle = _seed_user_a_domain_bundle(
        api_client, db_session, three_role_actors["user_a"]["headers"]
    )
    acc_id = bundle["acc1"]["id"]
    tx_id = bundle["tx"]["id"]
    att_id = bundle["attachment"]["id"]
    tag_id = bundle["tag"]["id"]
    cat_id = bundle["user_cat"]["id"]
    sub_id = bundle["user_sub"]["id"]
    sys_cat_id = bundle["sys_exp_cat_id"]
    tr_id = bundle["transfer"]["id"]
    budget_id = bundle["budget"]["id"]
    goal_id = bundle["goal"]["id"]
    batch_id = bundle["batch"]["id"]

    protected_routes: list[tuple[str, str, dict | None]] = [
        ("GET", "/api/v1/users/me", None),
        ("PATCH", "/api/v1/users/me", {"full_name": "Anon"}),
        ("PUT", "/api/v1/users/me/password", {"old_password": "x", "new_password": "y"}),
        ("GET", "/api/v1/accounts", None),
        ("POST", "/api/v1/accounts", {"name": "X", "kind": "cash", "currency_code": "VND"}),
        ("GET", f"/api/v1/accounts/{acc_id}", None),
        ("PATCH", f"/api/v1/accounts/{acc_id}", {"name": "Hacked"}),
        ("DELETE", f"/api/v1/accounts/{acc_id}", None),
        ("POST", f"/api/v1/accounts/{acc_id}/archive", None),
        ("POST", f"/api/v1/accounts/{acc_id}/unarchive", None),
        ("GET", f"/api/v1/accounts/{acc_id}/history", None),
        ("POST", f"/api/v1/accounts/{acc_id}/snapshot", None),
        ("GET", "/api/v1/transactions", None),
        ("POST", "/api/v1/transactions", {"account_id": acc_id, "kind": "expense", "amount": "1", "transaction_date": "2026-10-01"}),
        ("GET", f"/api/v1/transactions/{tx_id}", None),
        ("PATCH", f"/api/v1/transactions/{tx_id}", {"description": "hacked"}),
        ("DELETE", f"/api/v1/transactions/{tx_id}", None),
        ("GET", f"/api/v1/transactions/{tx_id}/tags", None),
        ("POST", f"/api/v1/transactions/{tx_id}/tags", {"tag_ids": [tag_id]}),
        ("DELETE", f"/api/v1/transactions/{tx_id}/tags/{tag_id}", None),
        ("GET", f"/api/v1/transactions/{tx_id}/attachments", None),
        ("GET", f"/api/v1/transactions/{tx_id}/attachments/{att_id}/download", None),
        ("DELETE", f"/api/v1/transactions/{tx_id}/attachments/{att_id}", None),
        ("GET", "/api/v1/transfers", None),
        ("POST", "/api/v1/transfers", {"from_account_id": acc_id, "to_account_id": bundle["acc2"]["id"], "amount": "1", "transaction_date": "2026-10-01"}),
        ("GET", f"/api/v1/transfers/{tr_id}", None),
        ("GET", "/api/v1/tags", None),
        ("POST", "/api/v1/tags", {"name": "anon-tag"}),
        ("PATCH", f"/api/v1/tags/{tag_id}", {"name": "hacked"}),
        ("DELETE", f"/api/v1/tags/{tag_id}", None),
        ("GET", "/api/v1/categories", None),
        ("POST", "/api/v1/categories", {"name": "Anon", "kind": "expense"}),
        ("PATCH", f"/api/v1/categories/{cat_id}", {"name": "Hacked"}),
        ("GET", f"/api/v1/categories/{sys_cat_id}/subcategories", None),
        ("POST", f"/api/v1/categories/{sys_cat_id}/subcategories", {"name": "Hacked"}),
        ("PATCH", f"/api/v1/categories/{sys_cat_id}/subcategories/{sub_id}", {"name": "Hacked"}),
        ("GET", "/api/v1/budgets", None),
        ("POST", "/api/v1/budgets", {"name": "X", "period_type": "monthly", "start_date": "2026-10-01", "end_date": "2026-10-31", "total_limit": "100"}),
        ("GET", f"/api/v1/budgets/{budget_id}", None),
        ("PUT", f"/api/v1/budgets/{budget_id}", {"name": "Hacked"}),
        ("DELETE", f"/api/v1/budgets/{budget_id}", None),
        ("POST", f"/api/v1/budgets/{budget_id}/categories", {"category_id": sys_cat_id, "limit_amount": "50"}),
        ("PUT", f"/api/v1/budgets/{budget_id}/categories/{sys_cat_id}", {"limit_amount": "50"}),
        ("DELETE", f"/api/v1/budgets/{budget_id}/categories/{sys_cat_id}", None),
        ("GET", f"/api/v1/budgets/{budget_id}/progress", None),
        ("GET", f"/api/v1/budgets/{budget_id}/alerts", None),
        ("GET", "/api/v1/goals", None),
        ("POST", "/api/v1/goals", {"name": "Anon Goal", "target_amount": "100"}),
        ("GET", f"/api/v1/goals/{goal_id}", None),
        ("PATCH", f"/api/v1/goals/{goal_id}", {"name": "Hacked"}),
        ("POST", f"/api/v1/goals/{goal_id}/cancel", None),
        ("POST", f"/api/v1/goals/{goal_id}/contributions", {"account_id": acc_id, "amount": "10"}),
        ("GET", "/api/v1/imports/batches", None),
        ("GET", f"/api/v1/imports/batches/{batch_id}", None),
        ("POST", f"/api/v1/imports/batches/{batch_id}/confirm", {"category_choices": []}),
        ("DELETE", f"/api/v1/imports/batches/{batch_id}", None),
        ("GET", "/api/v1/exchange-rates/latest?base_currency=USD&target_currency=VND", None),
        ("POST", "/api/v1/exchange-rates/sync", None),
    ]

    for method, url, payload in protected_routes:
        resp = api_client.request(method, url, json=payload)
        assert resp.status_code == 401, f"Expected 401 for anonymous {method} {url}, got {resp.status_code}: {resp.text}"


def test_m4_07_cross_tenant_idor_blocked_for_user_b_against_user_a(
    api_client: TestClient,
    db_session: Session,
    three_role_actors: dict[str, dict],
) -> None:
    """M4-07 (Role 2 vs Role 2 IDOR/BOLA): User B cannot read, mutate, or reference any resource owned by User A."""
    headers_a = three_role_actors["user_a"]["headers"]
    headers_b = three_role_actors["user_b"]["headers"]
    bundle = _seed_user_a_domain_bundle(api_client, db_session, headers_a)

    acc_id = bundle["acc1"]["id"]
    acc2_id = bundle["acc2"]["id"]
    tx_id = bundle["tx"]["id"]
    att_id = bundle["attachment"]["id"]
    tag_id = bundle["tag"]["id"]
    cat_id = bundle["user_cat"]["id"]
    sub_id = bundle["user_sub"]["id"]
    sys_cat_id = bundle["sys_exp_cat_id"]
    tr_id = bundle["transfer"]["id"]
    budget_id = bundle["budget"]["id"]
    goal_id = bundle["goal"]["id"]
    batch_id = bundle["batch"]["id"]

    # Create User B's own account and transaction to test cross-referencing User A's tags/subcategories
    acc_b = api_create_account(
        api_client, headers_b, name="UserB Wallet", kind="cash", opening_balance="500000.00"
    )

    idor_checks: list[tuple[str, str, dict | None, set[int]]] = [
        ("GET", f"/api/v1/accounts/{acc_id}", None, {403, 404}),
        ("PATCH", f"/api/v1/accounts/{acc_id}", {"name": "Stolen"}, {403, 404}),
        ("DELETE", f"/api/v1/accounts/{acc_id}", None, {403, 404}),
        ("POST", f"/api/v1/accounts/{acc_id}/archive", None, {403, 404}),
        ("POST", f"/api/v1/accounts/{acc_id}/unarchive", None, {403, 404}),
        ("GET", f"/api/v1/accounts/{acc_id}/history", None, {403, 404}),
        ("POST", f"/api/v1/accounts/{acc_id}/snapshot", None, {403, 404}),
        ("POST", "/api/v1/transactions", {"account_id": acc_id, "kind": "expense", "amount": "1000.00", "transaction_date": date.today().isoformat()}, {403, 404}),
        ("POST", "/api/v1/transactions", {"account_id": acc_b["id"], "kind": "expense", "category_id": sys_cat_id, "subcategory_id": sub_id, "amount": "1000.00", "transaction_date": date.today().isoformat()}, {403, 404, 422}),
        ("POST", "/api/v1/transactions", {"account_id": acc_b["id"], "kind": "expense", "amount": "1000.00", "transaction_date": date.today().isoformat(), "tag_ids": [tag_id]}, {403, 404, 422}),
        ("GET", f"/api/v1/transactions/{tx_id}", None, {403, 404}),
        ("PATCH", f"/api/v1/transactions/{tx_id}", {"description": "IDOR edit"}, {403, 404}),
        ("DELETE", f"/api/v1/transactions/{tx_id}", None, {403, 404}),
        ("GET", f"/api/v1/transactions/{tx_id}/tags", None, {403, 404}),
        ("POST", f"/api/v1/transactions/{tx_id}/tags", {"tag_ids": [tag_id]}, {403, 404}),
        ("DELETE", f"/api/v1/transactions/{tx_id}/tags/{tag_id}", None, {403, 404}),
        ("GET", f"/api/v1/transactions/{tx_id}/attachments", None, {403, 404}),
        ("GET", f"/api/v1/transactions/{tx_id}/attachments/{att_id}/download", None, {403, 404}),
        ("DELETE", f"/api/v1/transactions/{tx_id}/attachments/{att_id}", None, {403, 404}),
        ("POST", "/api/v1/transfers", {"from_account_id": acc_id, "to_account_id": acc_b["id"], "amount": "1000.00", "transaction_date": date.today().isoformat()}, {403, 404, 422}),
        ("POST", "/api/v1/transfers", {"from_account_id": acc_b["id"], "to_account_id": acc2_id, "amount": "1000.00", "transaction_date": date.today().isoformat()}, {403, 404, 422}),
        ("GET", f"/api/v1/transfers/{tr_id}", None, {403, 404}),
        ("PATCH", f"/api/v1/tags/{tag_id}", {"name": "stolen"}, {403, 404}),
        ("DELETE", f"/api/v1/tags/{tag_id}", None, {403, 404}),
        ("PATCH", f"/api/v1/categories/{cat_id}", {"name": "stolen"}, {403, 404}),
        ("GET", f"/api/v1/categories/{cat_id}/subcategories", None, {403, 404}),
        ("POST", f"/api/v1/categories/{cat_id}/subcategories", {"name": "stolen"}, {403, 404}),
        ("PATCH", f"/api/v1/categories/{sys_cat_id}/subcategories/{sub_id}", {"name": "stolen"}, {403, 404}),
        ("GET", f"/api/v1/budgets/{budget_id}", None, {403, 404}),
        ("PUT", f"/api/v1/budgets/{budget_id}", {"name": "stolen"}, {403, 404}),
        ("DELETE", f"/api/v1/budgets/{budget_id}", None, {403, 404}),
        ("POST", f"/api/v1/budgets/{budget_id}/categories", {"category_id": sys_cat_id, "limit_amount": "100.00"}, {403, 404}),
        ("PUT", f"/api/v1/budgets/{budget_id}/categories/{sys_cat_id}", {"limit_amount": "100.00"}, {403, 404}),
        ("DELETE", f"/api/v1/budgets/{budget_id}/categories/{sys_cat_id}", None, {403, 404}),
        ("GET", f"/api/v1/budgets/{budget_id}/progress", None, {403, 404}),
        ("GET", f"/api/v1/budgets/{budget_id}/alerts", None, {403, 404}),
        ("GET", f"/api/v1/goals/{goal_id}", None, {403, 404}),
        ("PATCH", f"/api/v1/goals/{goal_id}", {"name": "stolen"}, {403, 404}),
        ("POST", f"/api/v1/goals/{goal_id}/cancel", None, {403, 404}),
        ("POST", f"/api/v1/goals/{goal_id}/contributions", {"account_id": acc_b["id"], "amount": "1000.00"}, {403, 404}),
        ("GET", f"/api/v1/imports/batches/{batch_id}", None, {403, 404}),
        ("POST", f"/api/v1/imports/batches/{batch_id}/confirm", {"category_choices": []}, {403, 404}),
        ("DELETE", f"/api/v1/imports/batches/{batch_id}", None, {403, 404}),
    ]

    for method, url, payload, expected_codes in idor_checks:
        resp = api_client.request(method, url, headers=headers_b, json=payload)
        assert resp.status_code in expected_codes, (
            f"IDOR violation on {method} {url}: expected {expected_codes}, got {resp.status_code} ({resp.text})"
        )

    # Also verify cross-tenant multipart upload & import preview referencing User A's account
    att_idor = api_client.post(
        f"/api/v1/transactions/{tx_id}/attachments",
        headers=headers_b,
        files={"file": ("evil.png", VALID_PNG_BYTES, "image/png")},
    )
    assert att_idor.status_code in {403, 404}

    imp_idor = api_client.post(
        "/api/v1/imports/preview",
        headers=headers_b,
        data={"account_id": acc_id},
        files={"file": ("idor.csv", VALID_CSV_BYTES, "text/csv")},
    )
    assert imp_idor.status_code in {403, 404}

    # Verify User A's account balance & entities remain untouched in DB
    db_session.expire_all()
    acc_db = db_session.get(Account, UUID(acc_id))
    assert acc_db is not None
    # 1,000,000 - 50,000 (tx) - 20,000 (transfer) = 930,000.00
    assert acc_db.current_balance == Decimal("930000.00")
    assert db_session.get(Transaction, UUID(tx_id)) is not None
    assert db_session.get(Budget, UUID(budget_id)) is not None
    assert db_session.get(SavingsGoal, UUID(goal_id)) is not None
    assert db_session.get(Transfer, UUID(tr_id)) is not None
    assert db_session.get(Tag, tag_id).name == "usera-tag"
    assert db_session.get(TransactionCategory, cat_id).name == "UserA Custom Exp"


def test_m4_07_admin_and_system_resource_rbac_plus_mass_assignment(
    api_client: TestClient,
    db_session: Session,
    three_role_actors: dict[str, dict],
) -> None:
    """
    M4-07 (Role 3 Admin vs User + System Resource + Mass Assignment):
    - Only admin can POST /exchange-rates/sync (user gets 403).
    - Neither user nor admin user-API can mutate system categories/subcategories (403).
    - Registering with extra role/status fields cannot escalate to admin.
    """
    headers_a = three_role_actors["user_a"]["headers"]
    headers_b = three_role_actors["user_b"]["headers"]
    headers_admin = three_role_actors["admin"]["headers"]

    # 1. Exchange rate sync RBAC
    user_sync = api_client.post("/api/v1/exchange-rates/sync", headers=headers_a)
    assert user_sync.status_code == 403

    with patch("app.api.v1.exchange_rates.sync_vcb_exchange_rates", return_value=2):
        admin_sync = api_client.post("/api/v1/exchange-rates/sync", headers=headers_admin)
    assert admin_sync.status_code == 200
    assert admin_sync.json()["inserted"] == 2

    # 2. System category & subcategory protection (403 for both user and admin via user API)
    sys_sub = db_session.execute(
        text("SELECT id, category_id FROM transaction_subcategories WHERE user_id IS NULL ORDER BY id LIMIT 1")
    ).first()
    assert sys_sub is not None

    for actor_headers in (headers_a, headers_admin):
        patch_sys_cat = api_client.patch(
            f"/api/v1/categories/{sys_sub.category_id}",
            headers=actor_headers,
            json={"name": "Modified System Category"},
        )
        assert patch_sys_cat.status_code == 403

        patch_sys_sub = api_client.patch(
            f"/api/v1/categories/{sys_sub.category_id}/subcategories/{sys_sub.id}",
            headers=actor_headers,
            json={"name": "Modified System Subcategory"},
        )
        assert patch_sys_sub.status_code == 403

    # 3. Same-name subcategory isolation across User A and User B under same system category
    sub_a = api_client.post(
        f"/api/v1/categories/{sys_sub.category_id}/subcategories",
        headers=headers_a,
        json={"name": "Shared Name Sub"},
    )
    sub_b = api_client.post(
        f"/api/v1/categories/{sys_sub.category_id}/subcategories",
        headers=headers_b,
        json={"name": "Shared Name Sub"},
    )
    assert sub_a.status_code == 201 and sub_b.status_code == 201
    assert sub_a.json()["id"] != sub_b.json()["id"]
    assert sub_a.json()["user_id"] == str(three_role_actors["user_a"]["user"].id)
    assert sub_b.json()["user_id"] == str(three_role_actors["user_b"]["user"].id)

    # 4. Mass assignment on register cannot assign admin role or locked status
    reg = api_client.post(
        "/api/v1/auth/register",
        json={
            "email": "mass_assign@example.com",
            "username": "mass_assign_user",
            "password": "StrongPass!123",
            "roles": ["admin"],
            "role": "admin",
            "status": "locked",
        },
    )
    assert reg.status_code == 201, reg.text
    reg_headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    me = api_client.get("/api/v1/users/me", headers=reg_headers)
    assert me.status_code == 200
    assert me.json()["roles"] == ["user"]
    assert me.json()["status"] == "active"

    sync_blocked = api_client.post("/api/v1/exchange-rates/sync", headers=reg_headers)
    assert sync_blocked.status_code == 403
