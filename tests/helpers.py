from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, hash_refresh_token
from app.models.user import Role, User, UserRole, UserSession

ROOT_DIR = Path(__file__).resolve().parents[1]
FRONTEND_SRC_DIR = ROOT_DIR / "frontend" / "src"


def future_goal_deadline(days: int = 365) -> str:
    """Returns a relative future ISO date so goal tests never go stale on fixed calendar years."""
    return (date.today() + timedelta(days=days)).isoformat()


def frontend_source_files() -> list[Path]:
    """Lists runtime JS/JSX/TS/TSX source files under `frontend/src`, excluding tests/specs."""
    allowed_suffixes = {".js", ".jsx", ".ts", ".tsx"}
    return sorted(
        path
        for path in FRONTEND_SRC_DIR.rglob("*")
        if path.is_file()
        and path.suffix in allowed_suffixes
        and ".test." not in path.name
        and ".spec." not in path.name
    )


def create_user_with_token(
    db: Session,
    *,
    email: str,
    username: str,
    password: str = "StrongPass!123",
    role_code: str = "user",
    status_value: str = "active",
) -> tuple[User, str, dict[str, str]]:
    """Seeds an active (or specified status) DB user + role + live UserSession and Bearer headers."""
    user = User(
        id=uuid4(),
        email=email.lower(),
        username=username,
        password_hash=hash_password(password),
        full_name=username,
        status=status_value,
        default_currency="VND",
        timezone="Asia/Ho_Chi_Minh",
        language="vi",
    )
    db.add(user)
    db.flush()

    role = db.query(Role).filter(Role.code == role_code).one()
    db.add(UserRole(user_id=user.id, role_id=role.id))

    session_id = uuid4()
    expires_at = datetime.now(timezone.utc) + timedelta(days=30)
    db.add(
        UserSession(
            id=session_id,
            user_id=user.id,
            refresh_token_hash=hash_refresh_token(f"seed-refresh-{session_id}"),
            expires_at=expires_at,
        )
    )
    db.commit()
    db.refresh(user)

    access_token = create_access_token(user.id, [role_code], session_id=session_id)
    headers = {"Authorization": f"Bearer {access_token}"}
    return user, access_token, headers


def api_create_account(
    client: TestClient,
    headers: dict[str, str],
    *,
    name: str,
    kind: str = "cash",
    currency_code: str = "VND",
    opening_balance: str = "0.00",
) -> dict:
    """Creates an account via API and asserts HTTP 201."""
    resp = client.post(
        "/api/v1/accounts",
        headers=headers,
        json={
            "name": name,
            "kind": kind,
            "currency_code": currency_code,
            "opening_balance": opening_balance,
        },
    )
    assert resp.status_code == 201, f"Account creation failed ({resp.status_code}): {resp.text}"
    return resp.json()


def api_create_transaction(
    client: TestClient,
    headers: dict[str, str],
    *,
    account_id: str,
    kind: str,
    amount: str,
    transaction_date: str | None = None,
    category_id: int | None = None,
    subcategory_id: int | None = None,
    description: str | None = None,
    tag_ids: list[int] | None = None,
    dedup_hash: str | None = None,
) -> dict:
    """Creates a transaction via API and asserts HTTP 201."""
    payload: dict = {
        "account_id": account_id,
        "kind": kind,
        "amount": amount,
        "transaction_date": transaction_date or date.today().isoformat(),
    }
    if category_id is not None:
        payload["category_id"] = category_id
    if subcategory_id is not None:
        payload["subcategory_id"] = subcategory_id
    if description is not None:
        payload["description"] = description
    if tag_ids is not None:
        payload["tag_ids"] = tag_ids
    if dedup_hash is not None:
        payload["dedup_hash"] = dedup_hash

    resp = client.post("/api/v1/transactions", headers=headers, json=payload)
    assert resp.status_code == 201, f"Transaction creation failed ({resp.status_code}): {resp.text}"
    return resp.json()


def api_create_goal(
    client: TestClient,
    headers: dict[str, str],
    *,
    name: str,
    target_amount: str,
    deadline: str | None = None,
) -> dict:
    """Creates a savings goal via API and asserts HTTP 201."""
    resp = client.post(
        "/api/v1/goals",
        headers=headers,
        json={
            "name": name,
            "target_amount": target_amount,
            "deadline": deadline or future_goal_deadline(),
        },
    )
    assert resp.status_code == 201, f"Goal creation failed ({resp.status_code}): {resp.text}"
    return resp.json()
