import re
import time
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, Mock, patch
from uuid import uuid4

from fastapi import HTTPException

from app.api.v1.auth import get_auth_providers, google_login
from app.core.config import settings
from app.core.rate_limit import rate_limiter
from app.core.security import decode_token
from app.models.user import Role, User, UserOAuthAccount
from app.schemas.user import GoogleLoginRequest, LoginRequest, UserRead
from app.services.auth_service import AuthService, AuthenticationError
from app.services.google_oauth_service import (
    GoogleOAuthError,
    GoogleOAuthNotConfiguredError,
    GoogleOAuthService,
    GoogleUserInfo,
)
from app.services.user_service import InvalidPasswordError, UserService


def _fake_request(ip: str = "127.0.0.1") -> SimpleNamespace:
    return SimpleNamespace(
        headers={"user-agent": "unittest-agent"},
        client=SimpleNamespace(host=ip),
    )


class GoogleOAuthServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.svc = GoogleOAuthService()
        self.valid_client_id = "test-client-123.apps.googleusercontent.com"

    def test_disabled_or_missing_client_id_raises_not_configured(self) -> None:
        with patch.object(settings, "google_oauth_enabled", False):
            with self.assertRaises(GoogleOAuthNotConfiguredError):
                self.svc.verify_id_token("a-valid-length-token-123456")

        with (
            patch.object(settings, "google_oauth_enabled", True),
            patch.object(settings, "google_client_id", ""),
        ):
            with self.assertRaises(GoogleOAuthNotConfiguredError):
                self.svc.verify_id_token("a-valid-length-token-123456")

    def test_validate_claims_accepts_valid_google_claims(self) -> None:
        claims = {
            "iss": "https://accounts.google.com",
            "aud": self.valid_client_id,
            "exp": str(int(time.time()) + 3600),
            "sub": "109876543210987654321",
            "email": "Alice.Nguyen@Gmail.com",
            "email_verified": "true",
            "name": "Alice Nguyen",
            "picture": "https://lh3.googleusercontent.com/a/avatar.png",
        }
        info = self.svc._validate_claims(claims, self.valid_client_id)
        self.assertEqual(info.sub, "109876543210987654321")
        self.assertEqual(info.email, "alice.nguyen@gmail.com")
        self.assertTrue(info.email_verified)
        self.assertEqual(info.full_name, "Alice Nguyen")
        self.assertEqual(info.avatar_url, "https://lh3.googleusercontent.com/a/avatar.png")

    def test_validate_claims_rejects_unverified_email_wrong_aud_wrong_iss_and_expired(self) -> None:
        base = {
            "iss": "https://accounts.google.com",
            "aud": self.valid_client_id,
            "exp": str(int(time.time()) + 3600),
            "sub": "sub-123",
            "email": "user@gmail.com",
            "email_verified": True,
        }

        # TC-O04: Unverified email
        for bad_verified in (False, "false", None, "0"):
            bad = dict(base, email_verified=bad_verified)
            with self.assertRaises(GoogleOAuthError):
                self.svc._validate_claims(bad, self.valid_client_id)

        # TC-O05: Audience mismatch (Confused Deputy protection)
        with self.assertRaises(GoogleOAuthError):
            self.svc._validate_claims(
                dict(base, aud="another-app.apps.googleusercontent.com"),
                self.valid_client_id,
            )

        # TC-O05: Wrong issuer
        with self.assertRaises(GoogleOAuthError):
            self.svc._validate_claims(dict(base, iss="https://evil.example.com"), self.valid_client_id)

        # TC-O05: Expired token
        with self.assertRaises(GoogleOAuthError):
            self.svc._validate_claims(
                dict(base, exp=str(int(time.time()) - 120)),
                self.valid_client_id,
            )

    def test_validate_claims_strips_non_https_avatar_url(self) -> None:
        claims = {
            "iss": "accounts.google.com",
            "aud": self.valid_client_id,
            "exp": int(time.time()) + 300,
            "sub": "sub-xss",
            "email": "safe@gmail.com",
            "email_verified": True,
            "picture": "javascript:alert(1)",
        }
        info = self.svc._validate_claims(claims, self.valid_client_id)
        self.assertIsNone(info.avatar_url)


class GoogleOAuthAuthFlowTests(unittest.TestCase):
    def setUp(self) -> None:
        rate_limiter.reset()
        self.db = MagicMock()
        self.user_repo = Mock()
        self.session_repo = Mock()
        self.currency_repo = Mock()
        self.reset_token_repo = Mock()
        self.audit_repo = Mock()
        self.oauth_repo = Mock()
        self.google_service = Mock()
        self.user_role = Role(id=1, code="user", name="User")

        self.auth_service = AuthService(
            db=self.db,
            user_repo=self.user_repo,
            session_repo=self.session_repo,
            currency_repo=self.currency_repo,
            reset_token_repo=self.reset_token_repo,
            audit_repo=self.audit_repo,
            oauth_repo=self.oauth_repo,
            google_oauth_service=self.google_service,
        )

    def tearDown(self) -> None:
        rate_limiter.reset()

    # TC-O01: Brand-new user registers & signs in via Google
    def test_new_google_user_auto_registers_and_receives_session_bound_tokens(self) -> None:
        self.google_service.verify_id_token.return_value = GoogleUserInfo(
            sub="google-sub-001",
            email="new.user@gmail.com",
            email_verified=True,
            full_name="New User",
            avatar_url="https://lh3.googleusercontent.com/pic1",
        )
        self.oauth_repo.get_by_provider_user_id.return_value = None
        self.user_repo.get_by_email.return_value = None
        self.user_repo.get_role_by_code.return_value = self.user_role
        self.user_repo.exists_by_username.return_value = False

        def fake_create_user(user: User, role=None):
            user.id = uuid4()
            user.status = "active"
            user.roles = [role] if role else []
            return user

        self.user_repo.create.side_effect = fake_create_user

        user, pair = self.auth_service.login_with_google("valid-google-id-token", _fake_request())

        self.assertIsNone(user.password_hash)
        self.assertFalse(user.has_password)
        self.assertEqual(user.email, "new.user@gmail.com")
        self.assertEqual(user.username, "new.user")
        self.assertEqual(user.default_currency, "VND")
        self.oauth_repo.create.assert_called_once()
        created_oauth = self.oauth_repo.create.call_args.args[0]
        self.assertIsInstance(created_oauth, UserOAuthAccount)
        self.assertEqual(created_oauth.provider, "google")
        self.assertEqual(created_oauth.provider_user_id, "google-sub-001")

        # Verify session-bound access token has 'sid'
        access_payload = decode_token(pair.access_token, "access")
        self.assertEqual(access_payload["sub"], str(user.id))
        self.assertIn("sid", access_payload)
        self.session_repo.create.assert_called_once()

        # Verify audit log action
        self.audit_repo.log.assert_called_once()
        self.assertEqual(self.audit_repo.log.call_args.kwargs["action"], "USER_REGISTERED_GOOGLE")
        self.db.commit.assert_called_once()

    # TC-O02: Returning Google user signs in by sub
    def test_existing_google_user_signs_in_by_sub_without_creating_duplicate(self) -> None:
        uid = uuid4()
        existing_user = SimpleNamespace(
            id=uid,
            email="alice@gmail.com",
            username="alice",
            password_hash=None,
            status="active",
            roles=[self.user_role],
        )
        existing_oauth = SimpleNamespace(
            id=uuid4(),
            user_id=uid,
            provider="google",
            provider_user_id="google-sub-002",
            provider_email="old.alice@gmail.com",
            avatar_url=None,
        )
        self.google_service.verify_id_token.return_value = GoogleUserInfo(
            sub="google-sub-002",
            email="alice@gmail.com",
            email_verified=True,
            full_name="Alice",
            avatar_url="https://lh3.googleusercontent.com/new-pic",
        )
        self.oauth_repo.get_by_provider_user_id.return_value = existing_oauth
        self.user_repo.get_by_id_with_roles.return_value = existing_user

        user, pair = self.auth_service.login_with_google("valid-google-id-token", _fake_request())

        self.assertIs(user, existing_user)
        self.user_repo.create.assert_not_called()
        self.oauth_repo.create.assert_not_called()
        self.assertEqual(existing_oauth.provider_email, "alice@gmail.com")
        self.assertEqual(existing_oauth.avatar_url, "https://lh3.googleusercontent.com/new-pic")
        self.assertEqual(self.audit_repo.log.call_args.kwargs["action"], "LOGIN_GOOGLE_SUCCESS")
        self.assertIsNotNone(pair.access_token)

    # TC-O03: Auto account linking for existing email/password user
    def test_auto_links_existing_active_email_user(self) -> None:
        uid = uuid4()
        existing_user = SimpleNamespace(
            id=uid,
            email="existing@gmail.com",
            username="existing_user",
            password_hash="$2b$12$existinghash",
            status="active",
            roles=[self.user_role],
        )
        self.google_service.verify_id_token.return_value = GoogleUserInfo(
            sub="google-sub-003",
            email="existing@gmail.com",
            email_verified=True,
            full_name="Existing User",
            avatar_url=None,
        )
        self.oauth_repo.get_by_provider_user_id.return_value = None
        self.user_repo.get_by_email.return_value = existing_user

        user, pair = self.auth_service.login_with_google("valid-google-id-token", _fake_request())

        self.assertIs(user, existing_user)
        self.user_repo.create.assert_not_called()
        self.oauth_repo.create.assert_called_once()
        linked = self.oauth_repo.create.call_args.args[0]
        self.assertEqual(linked.user_id, uid)
        self.assertEqual(linked.provider_user_id, "google-sub-003")
        self.assertEqual(self.audit_repo.log.call_args.kwargs["action"], "OAUTH_ACCOUNT_LINKED")
        self.assertIsNotNone(pair.refresh_token)

    # TC-O06: Locked user cannot bypass Admin lock using Google OAuth
    def test_locked_user_is_rejected_on_google_login(self) -> None:
        uid = uuid4()
        locked_user = SimpleNamespace(
            id=uid,
            email="locked@gmail.com",
            username="locked_user",
            password_hash=None,
            status="locked",
            roles=[self.user_role],
        )
        self.google_service.verify_id_token.return_value = GoogleUserInfo(
            sub="google-sub-locked",
            email="locked@gmail.com",
            email_verified=True,
        )
        self.oauth_repo.get_by_provider_user_id.return_value = SimpleNamespace(
            user_id=uid, provider="google", provider_user_id="google-sub-locked"
        )
        self.user_repo.get_by_id_with_roles.return_value = locked_user

        with self.assertRaises(AuthenticationError):
            self.auth_service.login_with_google("valid-google-id-token", _fake_request())

        self.session_repo.create.assert_not_called()

    # TC-O07: OAuth-only user (password_hash=None) does not crash password login or password change
    def test_oauth_only_user_password_login_and_change_password_fail_safely(self) -> None:
        oauth_only_user = SimpleNamespace(
            id=uuid4(),
            email="oauthonly@gmail.com",
            username="oauthonly",
            password_hash=None,
            status="active",
            roles=[self.user_role],
            last_login_at=None,
        )
        self.user_repo.get_by_email.return_value = oauth_only_user
        self.audit_repo.count_recent_failed_logins.return_value = 0

        with self.assertRaises(AuthenticationError):
            self.auth_service.login(
                LoginRequest(email="oauthonly@gmail.com", password="SomePassword123@"),
                _fake_request(),
            )

        user_svc = UserService(
            db=self.db,
            user_repo=self.user_repo,
            currency_repo=self.currency_repo,
            session_repo=self.session_repo,
            audit_repo=self.audit_repo,
        )
        with self.assertRaises(InvalidPasswordError):
            user_svc.change_password(
                oauth_only_user,  # type: ignore[arg-type]
                "OldPassword123@",
                "BrandNewStrong123@",
            )

    # TC-O08: Username collision generates unique valid username
    def test_username_collision_appends_random_suffix(self) -> None:
        self.user_repo.exists_by_username.side_effect = [True, False]
        generated = self.auth_service._generate_unique_username("demo@company.com")
        self.assertTrue(generated.startswith("demo_"))
        self.assertRegex(generated, r"^[A-Za-z0-9_.-]{3,50}$")

    # TC-O10: SQL Injection payloads in Google claims/username are safely sanitized
    def test_sql_injection_payload_in_claims_is_sanitized_and_safe(self) -> None:
        sqli_email = "' OR '1'='1; DROP TABLE users;--@gmail.com"
        self.user_repo.exists_by_username.return_value = False
        generated = self.auth_service._generate_unique_username(sqli_email)
        self.assertRegex(generated, r"^[A-Za-z0-9_.-]{3,50}$")
        self.assertNotIn("'", generated)
        self.assertNotIn(";", generated)
        self.assertNotIn(" ", generated)

        # Invalid SQLi id_token triggers LOGIN_GOOGLE_FAILED without crashing
        self.google_service.verify_id_token.side_effect = GoogleOAuthError("Invalid token")
        with self.assertRaises(AuthenticationError):
            self.auth_service.login_with_google("' OR 1=1; DROP TABLE users;--", _fake_request())
        self.assertEqual(self.audit_repo.log.call_args.kwargs["action"], "LOGIN_GOOGLE_FAILED")

    # TC-O09: Router endpoints (/auth/providers & /auth/google)
    def test_providers_endpoint_and_google_endpoint_feature_flag(self) -> None:
        with patch.object(settings, "google_oauth_enabled", False):
            providers = get_auth_providers()
            self.assertFalse(providers.google.enabled)
            self.assertIsNone(providers.google.client_id)

        with (
            patch.object(settings, "google_oauth_enabled", True),
            patch.object(settings, "google_client_id", "demo-client.apps.googleusercontent.com"),
        ):
            providers = get_auth_providers()
            self.assertTrue(providers.google.enabled)
            self.assertEqual(providers.google.client_id, "demo-client.apps.googleusercontent.com")

        # Disabled Google OAuth -> 503 Service Unavailable
        mock_auth_svc = Mock()
        mock_auth_svc.login_with_google.side_effect = GoogleOAuthNotConfiguredError("disabled")
        with self.assertRaises(HTTPException) as ctx:
            google_login(
                data=GoogleLoginRequest(id_token="a-valid-length-google-token"),
                request=_fake_request(),
                auth_service=mock_auth_svc,
                db=self.db,
            )
        self.assertEqual(ctx.exception.status_code, 503)

    def test_user_read_includes_has_password_flag(self) -> None:
        oauth_user = User(
            id=uuid4(),
            email="oauth@gmail.com",
            username="oauth_user",
            password_hash=None,
            full_name="OAuth User",
            status="active",
            default_currency="VND",
            timezone="Asia/Ho_Chi_Minh",
            language="vi",
        )
        read_model = UserRead.model_validate(oauth_user)
        self.assertFalse(read_model.has_password)


if __name__ == "__main__":
    unittest.main()
