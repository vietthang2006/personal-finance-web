from datetime import datetime, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import Mock
from uuid import uuid4

from fastapi.testclient import TestClient

from app.api.deps import get_admin_service, get_current_user, get_db, get_user_repository
from app.core.security import create_access_token
from app.main import app
from app.schemas.admin import (
    AdminAuditLogItem,
    AdminAuditLogListResponse,
    AdminOverviewResources,
    AdminOverviewResponse,
    AdminOverviewSecurity,
    AdminOverviewUsers,
    AdminRevokeSessionsResponse,
    AdminSystemCategoryRead,
    AdminUserItem,
    AdminUserListResponse,
    AdminUserRolesUpdateResponse,
    AdminUserStatusUpdateResponse,
)
from app.services.admin_service import AdminConflictError, AdminNotFoundError


def _make_actor(*, roles: list[str], status: str = "active") -> SimpleNamespace:
    now = datetime(2026, 12, 4, 12, 0, tzinfo=timezone.utc)
    return SimpleNamespace(
        id=uuid4(),
        email="actor@example.com",
        username="actor",
        full_name="Actor",
        status=status,
        default_currency="VND",
        timezone="Asia/Ho_Chi_Minh",
        language="vi",
        has_password=True,
        roles=[SimpleNamespace(id=i + 1, code=code, name=code.title()) for i, code in enumerate(roles)],
        last_login_at=now,
        created_at=now,
        updated_at=now,
        _current_session_id=uuid4(),
    )


class AdminApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.admin_service = Mock()
        self.db = Mock()
        self.previous_overrides = dict(app.dependency_overrides)
        app.dependency_overrides[get_admin_service] = lambda: self.admin_service
        app.dependency_overrides[get_db] = lambda: self.db
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(self.previous_overrides)

    # ------------------------------------------------------------------
    # 1. Authentication & RBAC Enforcement (401 vs 403 vs 200)
    # ------------------------------------------------------------------
    def test_unauthenticated_request_returns_401(self) -> None:
        response = self.client.get("/api/v1/admin/overview")
        self.assertEqual(response.status_code, 401)

    def test_regular_user_receives_403_on_all_admin_endpoints(self) -> None:
        regular_user = _make_actor(roles=["user"])
        app.dependency_overrides[get_current_user] = lambda: regular_user

        endpoints = [
            ("GET", "/api/v1/admin/overview", None),
            ("GET", "/api/v1/admin/users", None),
            ("GET", f"/api/v1/admin/users/{uuid4()}", None),
            ("PATCH", f"/api/v1/admin/users/{uuid4()}/status", {"status": "locked"}),
            ("PUT", f"/api/v1/admin/users/{uuid4()}/roles", {"roles": ["user", "admin"]}),
            ("POST", f"/api/v1/admin/users/{uuid4()}/revoke-sessions", None),
            ("GET", "/api/v1/admin/categories", None),
            ("POST", "/api/v1/admin/categories", {"code": "travel", "name": "Du lịch", "kind": "expense"}),
            ("PATCH", "/api/v1/admin/categories/1", {"name": "Mới"}),
            ("POST", "/api/v1/admin/categories/1/subcategories", {"name": "Vé máy bay"}),
            ("PATCH", "/api/v1/admin/categories/1/subcategories/2", {"name": "Khách sạn"}),
            ("GET", "/api/v1/admin/audit-logs", None),
        ]

        for method, path, body in endpoints:
            res = self.client.request(method, path, json=body)
            self.assertEqual(res.status_code, 403, f"Expected 403 on {method} {path}, got {res.status_code}")
            self.assertEqual(res.json()["detail"], "Insufficient permissions")

    def test_real_jwt_checks_db_roles_realtime_and_blocks_demoted_or_locked_user(self) -> None:
        user_id = uuid4()
        session_id = uuid4()
        # Token claims "admin", simulating a token minted BEFORE the user was demoted
        token = create_access_token(user_id, ["user", "admin"], session_id=session_id)

        mock_user_repo = Mock()
        app.dependency_overrides[get_user_repository] = lambda: mock_user_repo

        # Case A: DB now shows only ["user"] -> immediate 403 despite stale JWT claim
        mock_user_repo.get_active_by_id_and_session.return_value = _make_actor(roles=["user"])
        res_demoted = self.client.get(
            "/api/v1/admin/overview",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(res_demoted.status_code, 403)

        # Case B: Session revoked or user locked -> repo returns None -> immediate 401
        mock_user_repo.get_active_by_id_and_session.return_value = None
        res_locked = self.client.get(
            "/api/v1/admin/overview",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(res_locked.status_code, 401)

    # ------------------------------------------------------------------
    # 2. Admin Happy Paths & Error Handling
    # ------------------------------------------------------------------
    def test_admin_overview_returns_200_with_no_store_header(self) -> None:
        admin_user = _make_actor(roles=["user", "admin"])
        app.dependency_overrides[get_current_user] = lambda: admin_user
        self.admin_service.get_overview.return_value = AdminOverviewResponse(
            users=AdminOverviewUsers(
                total=10, active=9, locked=1, admins=2, new_last_7_days=3, new_last_30_days=8
            ),
            resources=AdminOverviewResources(
                accounts=15, transactions=120, budgets=5, savings_goals=3, import_batches=2
            ),
            security_last_24h=AdminOverviewSecurity(failed_logins=4, temp_lockouts=0),
        )

        res = self.client.get("/api/v1/admin/overview")

        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.headers.get("Cache-Control"), "no-store")
        self.assertEqual(res.json()["users"]["admins"], 2)

    def test_admin_users_list_status_roles_and_revoke_sessions(self) -> None:
        admin_user = _make_actor(roles=["user", "admin"])
        app.dependency_overrides[get_current_user] = lambda: admin_user

        now = datetime(2026, 12, 4, 12, 0, tzinfo=timezone.utc)
        target_id = uuid4()
        item = AdminUserItem(
            id=target_id,
            email="u@example.com",
            username="normal_u",
            full_name="Normal User",
            status="active",
            default_currency="VND",
            timezone="Asia/Ho_Chi_Minh",
            language="vi",
            has_password=True,
            roles=["user"],
            last_login_at=now,
            created_at=now,
            updated_at=now,
        )

        self.admin_service.list_users.return_value = AdminUserListResponse(
            total=1, offset=0, limit=20, items=[item]
        )
        res_list = self.client.get("/api/v1/admin/users", params={"q": "normal", "status": "active", "role": "user"})
        self.assertEqual(res_list.status_code, 200)
        self.assertEqual(res_list.json()["total"], 1)

        locked_item = item.model_copy(update={"status": "locked"})
        self.admin_service.update_user_status.return_value = AdminUserStatusUpdateResponse(
            user=locked_item, revoked_sessions=2
        )
        res_lock = self.client.patch(
            f"/api/v1/admin/users/{target_id}/status",
            json={"status": "locked", "reason": "Spam"},
        )
        self.assertEqual(res_lock.status_code, 200)
        self.assertEqual(res_lock.json()["revoked_sessions"], 2)

        promoted_item = item.model_copy(update={"roles": ["admin", "user"]})
        self.admin_service.update_user_roles.return_value = AdminUserRolesUpdateResponse(
            user=promoted_item, revoked_sessions=0
        )
        res_roles = self.client.put(
            f"/api/v1/admin/users/{target_id}/roles",
            json={"roles": ["user", "admin"]},
        )
        self.assertEqual(res_roles.status_code, 200)
        self.assertEqual(res_roles.json()["user"]["roles"], ["admin", "user"])

        self.admin_service.revoke_user_sessions.return_value = AdminRevokeSessionsResponse(
            user_id=target_id, revoked_sessions=3
        )
        res_revoke = self.client.post(f"/api/v1/admin/users/{target_id}/revoke-sessions")
        self.assertEqual(res_revoke.status_code, 200)
        self.assertEqual(res_revoke.json()["revoked_sessions"], 3)

    def test_admin_conflict_and_not_found_roll_back_db(self) -> None:
        admin_user = _make_actor(roles=["user", "admin"])
        app.dependency_overrides[get_current_user] = lambda: admin_user

        self.admin_service.update_user_status.side_effect = AdminConflictError(
            "Cannot change your own account status"
        )
        res_conflict = self.client.patch(
            f"/api/v1/admin/users/{admin_user.id}/status",
            json={"status": "locked"},
        )
        self.assertEqual(res_conflict.status_code, 409)
        self.db.rollback.assert_called_once()

        self.admin_service.get_user_detail.side_effect = AdminNotFoundError("User not found")
        res_404 = self.client.get(f"/api/v1/admin/users/{uuid4()}")
        self.assertEqual(res_404.status_code, 404)

    def test_admin_system_categories_and_audit_logs(self) -> None:
        admin_user = _make_actor(roles=["user", "admin"])
        app.dependency_overrides[get_current_user] = lambda: admin_user
        now = datetime(2026, 12, 4, 12, 0, tzinfo=timezone.utc)

        cat = AdminSystemCategoryRead(
            id=50,
            user_id=None,
            code="travel",
            name="Du lịch",
            kind="expense",
            icon="plane",
            is_active=True,
            created_at=now,
            subcategories=[],
        )
        self.admin_service.create_system_category.return_value = cat
        res_cat = self.client.post(
            "/api/v1/admin/categories",
            json={"code": "TRAVEL", "name": "Du lịch", "kind": "expense", "icon": "plane"},
        )
        self.assertEqual(res_cat.status_code, 201)
        self.assertEqual(res_cat.json()["code"], "travel")

        self.admin_service.list_audit_logs.return_value = AdminAuditLogListResponse(
            total=1,
            offset=0,
            limit=50,
            items=[
                AdminAuditLogItem(
                    id=1,
                    actor_id=admin_user.id,
                    actor_email=admin_user.email,
                    actor_username=admin_user.username,
                    action="ADMIN_CATEGORY_CREATED",
                    entity_type="transaction_category",
                    entity_id="50",
                    changes={"code": "travel"},
                    ip_address="127.0.0.1",
                    created_at=now,
                )
            ],
        )
        res_logs = self.client.get("/api/v1/admin/audit-logs", params={"action": "ADMIN_CATEGORY_CREATED"})
        self.assertEqual(res_logs.status_code, 200)
        self.assertEqual(res_logs.json()["items"][0]["action"], "ADMIN_CATEGORY_CREATED")


if __name__ == "__main__":
    unittest.main()
