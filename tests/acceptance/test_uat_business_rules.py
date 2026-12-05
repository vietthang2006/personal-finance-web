from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.currency import ExchangeRate
from tests.helpers import api_create_account, api_create_transaction

pytestmark = [
    pytest.mark.acceptance,
    pytest.mark.backend,
    pytest.mark.requires_db,
    pytest.mark.uat,
]


def test_uat_multi_currency_net_worth_and_missing_rate_handling(
    api_client: TestClient,
    db_session: Session,
    three_role_actors: dict[str, dict],
) -> None:
    """
    UAT (BR-C / Multi-currency):
    - VND wallet + USD wallet with live exchange rate in `exchange_rates` converts accurately to `net_worth`.
    - EUR wallet WITHOUT exchange rate returns `balance_base=None` instead of 1:1 fallback.
    """
    headers = three_role_actors["user_a"]["headers"]
    db_session.add(
        ExchangeRate(
            base_currency="USD",
            target_currency="VND",
            rate_date=date.today(),
            rate=Decimal("25000.00"),
            source="VCB",
            rate_type="transfer_buy",
            fetched_at=datetime.now(timezone.utc),
        )
    )
    db_session.commit()

    api_create_account(api_client, headers, name="VND Wallet", kind="cash", currency_code="VND", opening_balance="1000000.00")
    api_create_account(api_client, headers, name="USD Wallet", kind="bank", currency_code="USD", opening_balance="10.00")
    api_create_account(api_client, headers, name="EUR Wallet", kind="bank", currency_code="EUR", opening_balance="50.00")

    summary = api_client.get("/api/v1/accounts", headers=headers)
    assert summary.status_code == 200
    data = summary.json()
    by_name = {a["name"]: a for a in data["accounts"]}
    assert Decimal(by_name["VND Wallet"]["balance_base"]) == Decimal("1000000.00")
    assert Decimal(by_name["USD Wallet"]["balance_base"]) == Decimal("250000.00")
    assert by_name["EUR Wallet"]["balance_base"] is None
    assert Decimal(data["total_assets_base"]) == Decimal("1250000.00")


def test_uat_budget_rearm_when_expense_deleted_then_recreated(
    api_client: TestClient,
    db_session: Session,
    three_role_actors: dict[str, dict],
) -> None:
    """
    UAT (Module F Budget Rearm):
    Exceeding budget triggers warning alert; deleting the expense drops spending below threshold
    and clears/rearms alert so recreating spending triggers cleanly again.
    """
    headers = three_role_actors["user_a"]["headers"]
    cat_id = db_session.execute(
        text("SELECT id FROM transaction_categories WHERE user_id IS NULL AND kind = 'expense' ORDER BY id LIMIT 1")
    ).scalar_one()
    acc = api_create_account(api_client, headers, name="Budget UAT", opening_balance="1000000.00")

    today = date.today()
    budget_resp = api_client.post(
        "/api/v1/budgets",
        headers=headers,
        json={
            "name": "UAT Budget",
            "period_type": "custom",
            "start_date": today.replace(day=1).isoformat(),
            "end_date": today.isoformat(),
            "total_limit": "200000.00",
            "categories": [{"category_id": cat_id, "limit_amount": "100000.00", "warn_percent": 80}],
        },
    )
    assert budget_resp.status_code == 201, budget_resp.text
    budget = budget_resp.json()

    tx = api_create_transaction(
        api_client,
        headers,
        account_id=acc["id"],
        kind="expense",
        category_id=cat_id,
        amount="90000.00",
        transaction_date=today.isoformat(),
    )
    alerts_before = api_client.get(f"/api/v1/budgets/{budget['id']}/alerts", headers=headers).json()
    assert any(a["level"] == "warning" for a in alerts_before)

    # Delete expense -> alert rearmed (cleared)
    assert api_client.delete(f"/api/v1/transactions/{tx['id']}", headers=headers).status_code == 204
    alerts_after_del = api_client.get(f"/api/v1/budgets/{budget['id']}/alerts", headers=headers).json()
    assert alerts_after_del == []

    # Recreate expense >= 80% threshold -> alert fires again cleanly
    api_create_transaction(
        api_client,
        headers,
        account_id=acc["id"],
        kind="expense",
        category_id=cat_id,
        amount="85000.00",
        transaction_date=today.isoformat(),
    )
    alerts_after_recreate = api_client.get(f"/api/v1/budgets/{budget['id']}/alerts", headers=headers).json()
    assert any(a["level"] == "warning" for a in alerts_after_recreate)
