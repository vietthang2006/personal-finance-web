from datetime import datetime, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import Mock
from uuid import uuid4

from pydantic import ValidationError

from app.schemas.admin import (
    AdminSystemCategoryCreate,
    AdminSystemCategoryUpdate,
    AdminSystemSubcategoryCreate,
    AdminSystemSubcategoryUpdate,
    AdminUserRolesUpdate,
    AdminUserStatusUpdate,
)
from app.services.admin_service import (
    AdminConflictError,
    AdminNotFoundError,
    AdminService,
    AdminValidationError,
)
from scripts.manage_admin import create_admin, demote_admin, promote_admin


def _make_role(code: str, role_id: int = 1) -> SimpleNamespace:
    return SimpleNamespace(id=role_id, code=code, name=code.title())


def _make_user(
    *,
    user_id=None,
    email: str = "user@example.com",
    username: str = "user1",
    status: str = "active",
    roles: list[str] | None = None,
    oauth_providers: list[str] | None = None,
) -> SimpleNamespace:
    now = datetime(2026, 12, 4, 12, 0, tzinfo=timezone.utc)
    role_objs = [_make_role(code, idx + 1) for idx, code in enumerate(roles or ["user"])]
    oauth_objs = [SimpleNamespace(provider=p) for p in (oauth_providers or [])]
    return SimpleNamespace(
        id=user_id or uuid4(),
        email=email,
        username=username,
        full_name="Test User",
        status=status,
        default_currency="VND",
        timezone="Asia/Ho_Chi_Minh",
        language="vi",
        has_password=True,
        roles=role_objs,
        oauth_accounts=oauth_objs,
        last_login_at=now,
        created_at=now,
        updated_at=now,
    )


class AdminServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = Mock()
        self.user_repo = Mock()
        self.session_repo = Mock()
        self.category_repo = Mock()
        self.audit_repo = Mock()
        self.admin = _make_user(
            email="admin@example.com",
            username="superadmin",
            roles=["user", "admin"],
        )
        self.service = AdminService(
            db=self.db,
            user_repo=self.user_repo,
            session_repo=self.session_repo,
            category_repo=self.category_repo,
            audit_repo=self.audit_repo,
        )

    # ------------------------------------------------------------------
    # Overview
    # ------------------------------------------------------------------
    def test_get_overview_aggregates_users_resources_and_security(self) -> None:
        self.user_repo.get_user_overview_stats.return_value = {
            "total": 25,
            "active": 23,
            "locked": 2,
            "admins": 2,
            "new_last_7_days": 5,
            "new_last_30_days": 14,
        }
        self.db.scalar.side_effect = [40, 320, 12, 8, 4]
        self.audit_repo.count_actions_since.return_value = {
            "LOGIN_FAILED": 9,
            "ACCOUNT_TEMP_LOCKED": 1,
        }

        result = self.service.get_overview()

        self.assertEqual(result.users.total, 25)
        self.assertEqual(result.users.admins, 2)
        self.assertEqual(result.resources.accounts, 40)
        self.assertEqual(result.resources.transactions, 320)
        self.assertEqual(result.resources.budgets, 12)
        self.assertEqual(result.resources.savings_goals, 8)
        self.assertEqual(result.resources.import_batches, 4)
        self.assertEqual(result.security_last_24h.failed_logins, 9)
        self.assertEqual(result.security_last_24h.temp_lockouts, 1)

    # ------------------------------------------------------------------
    # User Status & Guardrails
    # ------------------------------------------------------------------
    def test_lock_user_revokes_all_sessions_and_logs_audit(self) -> None:
        target = _make_user(email="victim@example.com", username="victim", roles=["user"])
        self.user_repo.get_by_id_for_update_with_roles.return_value = target
        self.session_repo.revoke_all_by_user_id.return_value = 3

        res = self.service.update_user_status(
            self.admin,
            target.id,
            AdminUserStatusUpdate(status="locked", reason="Suspicious activity"),
            ip_address="127.0.0.1",
        )

        self.assertEqual(res.user.status, "locked")
        self.assertEqual(res.revoked_sessions, 3)
        self.session_repo.revoke_all_by_user_id.assert_called_once_with(target.id)
        self.audit_repo.log.assert_called_once()
        self.assertEqual(self.audit_repo.log.call_args.kwargs["action"], "ADMIN_USER_STATUS_UPDATED")
        self.db.commit.assert_called_once()

    def test_unlock_user_does_not_revoke_sessions(self) -> None:
        target = _make_user(status="locked", roles=["user"])
        self.user_repo.get_by_id_for_update_with_roles.return_value = target

        res = self.service.update_user_status(
            self.admin,
            target.id,
            AdminUserStatusUpdate(status="active"),
        )

        self.assertEqual(res.user.status, "active")
        self.assertEqual(res.revoked_sessions, 0)
        self.session_repo.revoke_all_by_user_id.assert_not_called()
        self.db.commit.assert_called_once()

    def test_admin_cannot_change_own_status(self) -> None:
        self.user_repo.get_by_id_for_update_with_roles.return_value = self.admin

        with self.assertRaises(AdminConflictError):
            self.service.update_user_status(
                self.admin,
                self.admin.id,
                AdminUserStatusUpdate(status="locked"),
            )
        self.db.commit.assert_not_called()

    def test_cannot_lock_last_active_admin(self) -> None:
        other_admin = _make_user(email="other@example.com", username="otheradmin", roles=["user", "admin"])
        self.user_repo.get_by_id_for_update_with_roles.return_value = other_admin
        self.user_repo.count_active_admins.return_value = 1

        with self.assertRaises(AdminConflictError):
            self.service.update_user_status(
                self.admin,
                other_admin.id,
                AdminUserStatusUpdate(status="locked"),
            )
        self.session_repo.revoke_all_by_user_id.assert_not_called()

    # ------------------------------------------------------------------
    # Role Updates & Guardrails
    # ------------------------------------------------------------------
    def test_roles_schema_requires_base_user_role(self) -> None:
        with self.assertRaises(ValidationError):
            AdminUserRolesUpdate(roles=["admin"])

    def test_promote_user_to_admin_succeeds_without_revoking_sessions(self) -> None:
        target = _make_user(roles=["user"])
        self.user_repo.get_by_id_for_update_with_roles.return_value = target
        self.user_repo.get_roles_by_codes.return_value = [_make_role("admin", 2), _make_role("user", 1)]

        res = self.service.update_user_roles(
            self.admin,
            target.id,
            AdminUserRolesUpdate(roles=["user", "admin"]),
            ip_address="10.0.0.1",
        )

        self.assertEqual(res.user.roles, ["admin", "user"])
        self.assertEqual(res.revoked_sessions, 0)
        self.session_repo.revoke_all_by_user_id.assert_not_called()
        self.audit_repo.log.assert_called_once()
        self.assertEqual(self.audit_repo.log.call_args.kwargs["action"], "ADMIN_USER_ROLES_UPDATED")
        self.db.commit.assert_called_once()

    def test_demote_admin_revokes_sessions(self) -> None:
        other_admin = _make_user(email="a2@example.com", username="admin2", roles=["user", "admin"])
        self.user_repo.get_by_id_for_update_with_roles.return_value = other_admin
        self.user_repo.count_active_admins.return_value = 2
        self.user_repo.get_roles_by_codes.return_value = [_make_role("user", 1)]
        self.session_repo.revoke_all_by_user_id.return_value = 2

        res = self.service.update_user_roles(
            self.admin,
            other_admin.id,
            AdminUserRolesUpdate(roles=["user"]),
        )

        self.assertEqual(res.user.roles, ["user"])
        self.assertEqual(res.revoked_sessions, 2)
        self.session_repo.revoke_all_by_user_id.assert_called_once_with(other_admin.id)

    def test_admin_cannot_demote_self(self) -> None:
        self.user_repo.get_by_id_for_update_with_roles.return_value = self.admin

        with self.assertRaises(AdminConflictError):
            self.service.update_user_roles(
                self.admin,
                self.admin.id,
                AdminUserRolesUpdate(roles=["user"]),
            )

    def test_cannot_demote_last_active_admin(self) -> None:
        other_admin = _make_user(roles=["user", "admin"])
        self.user_repo.get_by_id_for_update_with_roles.return_value = other_admin
        self.user_repo.count_active_admins.return_value = 1

        with self.assertRaises(AdminConflictError):
            self.service.update_user_roles(
                self.admin,
                other_admin.id,
                AdminUserRolesUpdate(roles=["user"]),
            )

    # ------------------------------------------------------------------
    # Force Logout (Revoke Sessions)
    # ------------------------------------------------------------------
    def test_revoke_sessions_for_self_excludes_current_session(self) -> None:
        current_sid = uuid4()
        self.user_repo.get_by_id.return_value = self.admin
        self.session_repo.revoke_all_by_user_id.return_value = 1

        res = self.service.revoke_user_sessions(
            self.admin,
            self.admin.id,
            current_session_id=current_sid,
        )

        self.assertEqual(res.revoked_sessions, 1)
        self.session_repo.revoke_all_by_user_id.assert_called_once_with(
            self.admin.id,
            exclude_session_id=current_sid,
        )

    def test_revoke_sessions_for_other_user_revokes_all(self) -> None:
        target = _make_user()
        self.user_repo.get_by_id.return_value = target
        self.session_repo.revoke_all_by_user_id.return_value = 4

        res = self.service.revoke_user_sessions(
            self.admin,
            target.id,
            current_session_id=uuid4(),
        )

        self.assertEqual(res.revoked_sessions, 4)
        self.session_repo.revoke_all_by_user_id.assert_called_once_with(
            target.id,
            exclude_session_id=None,
        )

    # ------------------------------------------------------------------
    # System Categories & Subcategories
    # ------------------------------------------------------------------
    def test_create_system_category_rejects_duplicate_code(self) -> None:
        self.category_repo.system_code_exists.return_value = True

        with self.assertRaises(AdminConflictError):
            self.service.create_system_category(
                self.admin,
                AdminSystemCategoryCreate(code="food", name="Ăn uống", kind="expense"),
            )

    def test_update_system_category_blocks_deactivating_core_saving_category(self) -> None:
        saving_cat = SimpleNamespace(
            id=99,
            user_id=None,
            code="SAVING",
            name="Tiết kiệm",
            kind="expense",
            icon=None,
            is_active=True,
            created_at=datetime(2026, 12, 4, tzinfo=timezone.utc),
        )
        self.category_repo.get_system_category.return_value = saving_cat

        with self.assertRaises(AdminConflictError):
            self.service.update_system_category(
                self.admin,
                99,
                AdminSystemCategoryUpdate(is_active=False),
            )
        self.db.commit.assert_not_called()

    def test_update_system_category_allows_clearing_icon(self) -> None:
        cat = SimpleNamespace(
            id=1,
            user_id=None,
            code="food",
            name="Ăn uống",
            kind="expense",
            icon="utensils",
            is_active=True,
            created_at=datetime(2026, 12, 4, tzinfo=timezone.utc),
        )
        self.category_repo.get_system_category.return_value = cat
        self.category_repo.list_system_subcategories_for_categories.return_value = {1: []}

        res = self.service.update_system_category(
            self.admin,
            1,
            AdminSystemCategoryUpdate(icon=None),
        )

        self.assertIsNone(res.icon)
        self.assertIsNone(cat.icon)
        self.audit_repo.log.assert_called_once()
        self.db.commit.assert_called_once()

    def test_create_and_update_system_subcategory_guardrails(self) -> None:
        self.category_repo.get_system_category.return_value = None
        with self.assertRaises(AdminNotFoundError):
            self.service.create_system_subcategory(
                self.admin,
                123,
                AdminSystemSubcategoryCreate(name="Cà phê"),
            )

        self.category_repo.get_system_category.return_value = SimpleNamespace(id=1, user_id=None)
        self.category_repo.get_system_subcategory.return_value = SimpleNamespace(
            id=10,
            category_id=1,
            user_id=None,
            name="Cà phê",
            is_active=True,
        )
        self.category_repo.system_subcategory_name_exists.return_value = True
        with self.assertRaises(AdminConflictError):
            self.service.update_system_subcategory(
                self.admin,
                1,
                10,
                AdminSystemSubcategoryUpdate(name="Trà sữa"),
            )

    # ------------------------------------------------------------------
    # Audit Logs
    # ------------------------------------------------------------------
    def test_list_audit_logs_rejects_inverted_date_range(self) -> None:
        with self.assertRaises(AdminValidationError):
            self.service.list_audit_logs(
                from_dt=datetime(2026, 12, 5, tzinfo=timezone.utc),
                to_dt=datetime(2026, 12, 4, tzinfo=timezone.utc),
            )


class ManageAdminCliTests(unittest.TestCase):
    def test_cli_promote_and_demote_guards(self) -> None:
        user_role = _make_role("user", 1)
        admin_role = _make_role("admin", 2)
        target = _make_user(email="ops@example.com", username="opsuser", roles=["user"])

        with (
            unittest.mock.patch("scripts.manage_admin.UserRepository") as mock_user_repo_cls,
            unittest.mock.patch("scripts.manage_admin.UserSessionRepository") as mock_session_repo_cls,
            unittest.mock.patch("scripts.manage_admin.AuditLogRepository") as mock_audit_repo_cls,
        ):
            user_repo = mock_user_repo_cls.return_value
            session_repo = mock_session_repo_cls.return_value
            audit_repo = mock_audit_repo_cls.return_value
            db = Mock()

            user_repo.get_role_by_code.side_effect = lambda code: user_role if code == "user" else admin_role
            user_repo.get_by_email.return_value = target

            promoted = promote_admin(db, email="ops@example.com")
            self.assertEqual(sorted(r.code for r in promoted.roles), ["admin", "user"])
            audit_repo.log.assert_called_once()
            db.commit.assert_called_once()

            # Demoting the last active admin must fail
            user_repo.count_active_admins.return_value = 1
            with self.assertRaises(RuntimeError):
                demote_admin(db, email="ops@example.com")

            # Demoting when another admin exists succeeds and revokes sessions
            user_repo.count_active_admins.return_value = 2
            session_repo.revoke_all_by_user_id.return_value = 2
            demoted, revoked = demote_admin(db, email="ops@example.com")
            self.assertEqual([r.code for r in demoted.roles], ["user"])
            self.assertEqual(revoked, 2)

    def test_cli_create_admin_enforces_password_strength(self) -> None:
        db = Mock()
        with self.assertRaises(ValidationError):
            create_admin(
                db,
                email="boss@example.com",
                username="bossadmin",
                password="weak",
            )


if __name__ == "__main__":
    unittest.main()
