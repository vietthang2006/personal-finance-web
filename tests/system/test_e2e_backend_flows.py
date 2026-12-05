from __future__ import annotations

from datetime import date
from decimal import Decimal
from unittest.mock import patch

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session

from tests.helpers import api_create_account, api_create_goal

pytestmark = [
    pytest.mark.system,
    pytest.mark.backend,
    pytest.mark.requires_db,
    pytest.mark.e2e,
]

VALID_PDF_BYTES = b"%PDF-1.4\n%E2E Test Receipt\n1 0 obj <<>> endobj\ntrailer <<>>\n%%EOF\n"


def test_e2e_full_personal_finance_user_journey(
    api_client: TestClient,
    db_session: Session,
) -> None:
    """
    Full E2E Backend User Journey:
    Register -> Me -> Create Wallets -> Subcategory & Tag -> Expense + Attachment (Upload/Download/Delete)
    -> Internal Transfer -> Budget Progress & Alerts -> Savings Goal Contribution (Achieved)
    -> CSV Statement Import (Preview + Confirm) -> Logout (Session Revocation).
    """
    # 1. Register
    reg = api_client.post(
        "/api/v1/auth/register",
        json={
            "email": "e2e_journey@example.com",
            "username": "e2e_journey_user",
            "password": "StrongPass!987",
            "full_name": "E2E Tester",
            "default_currency": "VND",
        },
    )
    assert reg.status_code == 201, reg.text
    tokens = reg.json()
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}

    me = api_client.get("/api/v1/users/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["roles"] == ["user"]

    # 2. Create Cash & Bank accounts
    cash_acc = api_create_account(api_client, headers, name="Cash E2E", kind="cash", opening_balance="1000000.00")
    bank_acc = api_create_account(api_client, headers, name="Bank E2E", kind="bank", opening_balance="2000000.00")

    # 3. Pick seeded expense category & create custom subcategory + tag
    food_cat_id = db_session.execute(
        text("SELECT id FROM transaction_categories WHERE user_id IS NULL AND code = 'food' AND kind = 'expense'")
    ).scalar_one()
    sub = api_client.post(
        f"/api/v1/categories/{food_cat_id}/subcategories",
        headers=headers,
        json={"name": "Bánh mì E2E"},
    ).json()
    tag = api_client.post(
        "/api/v1/tags",
        headers=headers,
        json={"name": "daily-food", "color": "#228833"},
    ).json()

    # 4. Create Budget covering today
    today = date.today()
    month_start = today.replace(day=1).isoformat()
    next_month = (today.replace(day=28)).isoformat()
    budget = api_client.post(
        "/api/v1/budgets",
        headers=headers,
        json={
            "name": "E2E Monthly Budget",
            "period_type": "custom",
            "start_date": month_start,
            "end_date": today.isoformat() if today.day >= 28 else next_month,
            "total_limit": "500000.00",
            "categories": [{"category_id": food_cat_id, "limit_amount": "200000.00", "warn_percent": 80}],
        },
    )
    assert budget.status_code == 201, budget.text
    budget_id = budget.json()["id"]

    # 5. Create Expense Transaction (170,000 >= 80% of 200,000 -> warning alert!)
    tx_resp = api_client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "account_id": cash_acc["id"],
            "kind": "expense",
            "category_id": food_cat_id,
            "subcategory_id": sub["id"],
            "amount": "170000.00",
            "transaction_date": today.isoformat(),
            "description": "Lunch E2E",
            "tag_ids": [tag["id"]],
        },
    )
    assert tx_resp.status_code == 201, tx_resp.text
    tx_id = tx_resp.json()["id"]

    # 6. Upload, List, Download, Delete attachment
    up = api_client.post(
        f"/api/v1/transactions/{tx_id}/attachments",
        headers=headers,
        files={"file": ("receipt.pdf", VALID_PDF_BYTES, "application/pdf")},
    )
    assert up.status_code == 201, up.text
    att_id = up.json()["id"]

    dl = api_client.get(f"/api/v1/transactions/{tx_id}/attachments/{att_id}/download", headers=headers)
    assert dl.status_code == 200
    assert dl.content == VALID_PDF_BYTES

    assert api_client.delete(f"/api/v1/transactions/{tx_id}/attachments/{att_id}", headers=headers).status_code == 204

    # 7. Verify Budget Progress & Warning Alert
    prog = api_client.get(f"/api/v1/budgets/{budget_id}/progress", headers=headers)
    assert prog.status_code == 200
    assert Decimal(prog.json()["total_spent"]) == Decimal("170000.00")
    alerts = api_client.get(f"/api/v1/budgets/{budget_id}/alerts", headers=headers)
    assert alerts.status_code == 200
    assert any(a["level"] == "warning" for a in alerts.json())

    # 8. Internal Transfer Bank -> Cash (300,000)
    tr = api_client.post(
        "/api/v1/transfers",
        headers=headers,
        json={
            "from_account_id": bank_acc["id"],
            "to_account_id": cash_acc["id"],
            "amount": "300000.00",
            "transaction_date": today.isoformat(),
            "idempotency_key": "e2e-transfer-001",
        },
    )
    assert tr.status_code == 201, tr.text

    # 9. Savings Goal -> Contribute until Achieved
    goal = api_create_goal(api_client, headers, name="Emergency Fund E2E", target_amount="250000.00")
    contrib = api_client.post(
        f"/api/v1/goals/{goal['id']}/contributions",
        headers=headers,
        json={"account_id": bank_acc["id"], "amount": "250000.00"},
    )
    assert contrib.status_code == 201, contrib.text
    assert contrib.json()["goal"]["status"] == "achieved"

    # 10. CSV Statement Import (Preview + Confirm)
    csv_payload = (
        f"transaction_date,kind,amount,description,category_id\n"
        f"{today.isoformat()},income,100000,Bonus E2E,\n"
    ).encode("utf-8")
    preview = api_client.post(
        "/api/v1/imports/preview",
        headers=headers,
        data={"account_id": cash_acc["id"]},
        files={"file": ("e2e.csv", csv_payload, "text/csv")},
    )
    assert preview.status_code == 201, preview.text
    confirm = api_client.post(
        f"/api/v1/imports/batches/{preview.json()['id']}/confirm",
        headers=headers,
        json={"category_choices": []},
    )
    assert confirm.status_code == 200, confirm.text
    assert confirm.json()["imported_rows"] == 1

    # 11. Final Balance Verification:
    # Cash: 1,000,000 - 170,000 + 300,000 + 100,000 = 1,230,000.00
    # Bank: 2,000,000 - 300,000 - 250,000 = 1,450,000.00
    summary = api_client.get("/api/v1/accounts", headers=headers).json()
    by_id = {a["id"]: Decimal(a["current_balance"]) for a in summary["accounts"]}
    assert by_id[cash_acc["id"]] == Decimal("1230000.00")
    assert by_id[bank_acc["id"]] == Decimal("1450000.00")
    assert Decimal(summary["net_worth_base"]) == Decimal("2680000.00")

    # 12. Logout revokes session immediately
    logout = api_client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": tokens["refresh_token"]},
    )
    assert logout.status_code == 204
    assert api_client.get("/api/v1/users/me", headers=headers).status_code == 401


def test_e2e_password_reset_and_session_revocation_flow(
    api_client: TestClient,
) -> None:
    """E2E Security Journey: Register -> Forgot Password -> Reset -> Old Token Revoked -> Login New Password -> Change Password."""
    reg = api_client.post(
        "/api/v1/auth/register",
        json={
            "email": "e2e_reset@example.com",
            "username": "e2e_reset_user",
            "password": "InitialPass!123",
        },
    )
    assert reg.status_code == 201
    old_tokens = reg.json()

    captured_tokens: list[str] = []

    def _capture_reset_email(to_email: str, raw_token: str, expire_minutes: int | None = None) -> bool:
        captured_tokens.append(raw_token)
        return True

    with patch("app.services.email_service.EmailService.send_password_reset_email", side_effect=_capture_reset_email):
        forgot = api_client.post("/api/v1/auth/forgot-password", json={"email": "e2e_reset@example.com"})
    assert forgot.status_code == 200
    assert len(captured_tokens) == 1
    raw_reset_token = captured_tokens[0]

    reset = api_client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_reset_token, "new_password": "ResetPass!456"},
    )
    assert reset.status_code == 204

    # Old access token & refresh token must both be revoked after reset
    assert api_client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {old_tokens['access_token']}"}).status_code == 401
    assert api_client.post("/api/v1/auth/refresh", json={"refresh_token": old_tokens["refresh_token"]}).status_code == 401

    # Reusing same reset token must fail (401 Unauthorized per auth.py reset_password)
    assert api_client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_reset_token, "new_password": "AnotherPass!789"},
    ).status_code == 401

    # Login with new password succeeds
    login_new = api_client.post(
        "/api/v1/auth/login",
        json={"email": "e2e_reset@example.com", "password": "ResetPass!456"},
    )
    assert login_new.status_code == 200
    new_access = login_new.json()["access_token"]

    # Change password succeeds and current session remains active
    chg = api_client.put(
        "/api/v1/users/me/password",
        headers={"Authorization": f"Bearer {new_access}"},
        json={"old_password": "ResetPass!456", "new_password": "FinalPass!789"},
    )
    assert chg.status_code == 204
    assert api_client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {new_access}"}).status_code == 200
