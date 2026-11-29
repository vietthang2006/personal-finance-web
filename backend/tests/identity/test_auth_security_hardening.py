from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, Mock, patch
from uuid import uuid4

from fastapi import BackgroundTasks, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import ValidationError

from app.api.deps import get_current_user
from app.api.v1.auth import forgot_password
from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter, extract_client_ip, rate_limiter
from app.core.security import (
    DUMMY_PASSWORD_HASH,
    InvalidTokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_refresh_token,
    validate_password_strength,
)
from app.main import security_headers_middleware
from app.schemas.user import (
    ForgotPasswordRequest,
    LoginRequest,
    PasswordChangeRequest,
    ResetPasswordRequest,
    UserCreate,
)
from app.services.auth_service import AuthService, AuthenticationError
from app.services.email_service import EmailService
from app.services.exchange_rate_service import _parse_vcb_rates
from app.services.user_service import UserService, UserValidationError


def _drive_sync_coroutine(coro):
    try:
        coro.send(None)
    except StopIteration as stop:
        return stop.value
    raise AssertionError("Coroutine yielded unexpectedly")


class AuthSecurityHardeningTests(unittest.TestCase):
    def setUp(self) -> None:
        rate_limiter.reset()
        self.user_id = uuid4()
        self.session_id = uuid4()

    def tearDown(self) -> None:
        rate_limiter.reset()

    # ------------------------------------------------------------------
    # 1. SECRET_KEY & JWT Algorithm Configuration Hardening
    # ------------------------------------------------------------------
    def test_settings_rejects_short_or_placeholder_secret_key_and_none_alg(self) -> None:
        with self.assertRaises(ValidationError):
            Settings(secret_key="too-short-secret")

        with self.assertRaises(ValidationError):
            Settings(secret_key="replace-with-a-random-secret-of-at-least-32-characters")

        with self.assertRaises(ValidationError):
            Settings(
                secret_key="a-very-strong-random-secret-key-with-more-than-32-chars",
                algorithm="none",  # type: ignore[arg-type]
            )

    # ------------------------------------------------------------------
    # 2. Session-Bound Access Token & Immediate 0s Revocation
    # ------------------------------------------------------------------
    def test_access_token_requires_sid_and_revokes_immediately_when_session_closed(self) -> None:
        # Legacy/forged access token missing 'sid' is rejected
        token_without_sid = create_access_token(self.user_id, ["user"], session_id=None)
        with self.assertRaises(InvalidTokenError):
            decode_token(token_without_sid, "access")

        # Valid session-bound access token decodes properly
        valid_access = create_access_token(self.user_id, ["user"], session_id=self.session_id)
        payload = decode_token(valid_access, "access")
        self.assertEqual(payload["sid"], str(self.session_id))

        # Simulate revoked session in UserRepository.get_active_by_id_and_session -> None
        mock_user_repo = Mock()
        mock_user_repo.get_active_by_id_and_session.return_value = None
        creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials=valid_access)

        with self.assertRaises(HTTPException) as ctx:
            get_current_user(credentials=creds, user_repo=mock_user_repo)
        self.assertEqual(ctx.exception.status_code, 401)
        mock_user_repo.get_active_by_id_and_session.assert_called_once_with(
            self.user_id, self.session_id
        )

        # Active session resolves user and attaches _current_session_id
        active_user = SimpleNamespace(id=self.user_id, status="active", roles=[])
        mock_user_repo.get_active_by_id_and_session.return_value = active_user
        resolved = get_current_user(credentials=creds, user_repo=mock_user_repo)
        self.assertIs(resolved, active_user)
        self.assertEqual(getattr(resolved, "_current_session_id"), self.session_id)

    # ------------------------------------------------------------------
    # 3. Refresh Token Reuse Detection (Compromised Session Lockdown)
    # ------------------------------------------------------------------
    def test_replaying_old_refresh_token_revokes_all_user_sessions(self) -> None:
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(days=30)
        old_refresh = create_refresh_token(self.user_id, self.session_id, expires_at)
        rotated_refresh = create_refresh_token(self.user_id, self.session_id, expires_at)

        # DB already holds the new rotated hash; attacker replays old_refresh
        session = SimpleNamespace(
            id=self.session_id,
            user_id=self.user_id,
            refresh_token_hash=hash_refresh_token(rotated_refresh),
            expires_at=expires_at,
            revoked_at=None,
        )

        db = Mock()
        user_repo = Mock()
        session_repo = Mock()
        session_repo.get_by_id.return_value = session
        session_repo.revoke_all_by_user_id.return_value = 3
        audit_repo = Mock()

        service = AuthService(
            db=db,
            user_repo=user_repo,
            session_repo=session_repo,
            currency_repo=Mock(),
            reset_token_repo=Mock(),
            audit_repo=audit_repo,
            email_service=Mock(),
        )

        with self.assertRaises(AuthenticationError):
            service.rotate_refresh_token(old_refresh)

        session_repo.revoke_all_by_user_id.assert_called_once()
        audit_repo.log.assert_called_once()
        self.assertEqual(
            audit_repo.log.call_args.kwargs["action"],
            "REFRESH_TOKEN_REUSE_DETECTED",
        )
        db.commit.assert_called_once()

    # ------------------------------------------------------------------
    # 4. Strong Password Policy & Session Isolation on Change Password
    # ------------------------------------------------------------------
    def test_strong_password_policy_blocks_weak_and_identity_based_passwords(self) -> None:
        weak_samples = [
            "12345678",          # digits only
            "abcdefgh!",         # no uppercase, no digit
            "ABCDEFGH1!",        # no lowercase
            "Abcdefgh12",        # no special char
            "Abcd1111!",         # 4 consecutive identical chars
            "Password123!",      # common weak blocklist
            "A1!" + "ắ" * 35,    # > 72 UTF-8 bytes
        ]
        for pwd in weak_samples:
            with self.subTest(pwd=pwd):
                with self.assertRaises(ValueError):
                    validate_password_strength(pwd)

        # Rejects password containing username or email local-part
        with self.assertRaises(ValidationError):
            UserCreate(
                email="fin_master@example.com",
                username="finhero",
                password="My_finhero_2026!",
            )
        with self.assertRaises(ValidationError):
            UserCreate(
                email="fin_master@example.com",
                username="gooduser",
                password="Safe_fin_master#9",
            )

        # Rejects identical old and new password
        with self.assertRaises(ValidationError):
            PasswordChangeRequest(
                old_password="StrongVault#2026",
                new_password="StrongVault#2026",
            )

        # Valid strong password succeeds across all schemas
        created = UserCreate(
            email="valid@example.com",
            username="valid_user",
            password="StrongVault#2026",
        )
        self.assertEqual(created.username, "valid_user")
        reset_req = ResetPasswordRequest(token="tok", new_password="StrongVault#2026")
        self.assertEqual(reset_req.new_password, "StrongVault#2026")

    def test_change_password_revokes_other_sessions_but_keeps_current_session(self) -> None:
        old_hash = hash_password("OldStrong#2025")
        user = SimpleNamespace(
            id=self.user_id,
            email="owner@example.com",
            username="owner_user",
            password_hash=old_hash,
        )
        db = Mock()
        user_repo = Mock()
        session_repo = Mock()
        session_repo.revoke_all_by_user_id.return_value = 2
        audit_repo = Mock()
        email_service = Mock()

        svc = UserService(
            db=db,
            user_repo=user_repo,
            currency_repo=Mock(),
            session_repo=session_repo,
            audit_repo=audit_repo,
            email_service=email_service,
        )

        # Rejects new password containing user's email local-part
        with self.assertRaises(UserValidationError):
            svc.change_password(user, "OldStrong#2025", "New_owner_#2026")

        svc.change_password(
            user,
            "OldStrong#2025",
            "NewStrong#2026",
            current_session_id=self.session_id,
            ip_address="203.0.113.10",
        )
        session_repo.revoke_all_by_user_id.assert_called_once()
        self.assertEqual(
            session_repo.revoke_all_by_user_id.call_args.kwargs["exclude_session_id"],
            self.session_id,
        )
        db.commit.assert_called_once()
        email_service.send_password_changed_alert.assert_called_once_with(
            "owner@example.com", "203.0.113.10"
        )

    # ------------------------------------------------------------------
    # 5. Rate Limiter (429 + Retry-After, Anti-OOM LRU, Trusted Proxies)
    # ------------------------------------------------------------------
    def test_bounded_rate_limiter_enforces_window_and_caps_memory(self) -> None:
        limiter = SlidingWindowRateLimiter(max_keys=4)
        self.assertEqual(limiter.check("k1", 2, 60), (True, 0))
        self.assertEqual(limiter.check("k1", 2, 60), (True, 0))
        allowed, retry_after = limiter.check("k1", 2, 60)
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 1)

        # Insert 10 distinct keys -> bucket_count must never exceed max_keys=4
        for idx in range(10):
            limiter.check(f"churn-{idx}", 5, 60)
        self.assertLessEqual(limiter.bucket_count(), 4)

    def test_extract_client_ip_ignores_spoofed_xff_from_untrusted_peer(self) -> None:
        untrusted_req = SimpleNamespace(
            client=SimpleNamespace(host="198.51.100.77"),
            headers={"x-forwarded-for": "1.2.3.4"},
        )
        self.assertEqual(extract_client_ip(untrusted_req), "198.51.100.77")

        trusted_proxy_req = SimpleNamespace(
            client=SimpleNamespace(host="127.0.0.1"),
            headers={"x-forwarded-for": "203.0.113.55, 127.0.0.1"},
        )
        self.assertEqual(extract_client_ip(trusted_proxy_req), "203.0.113.55")

    def test_auth_endpoint_returns_429_with_retry_after_when_rate_limited(self) -> None:
        mock_auth_svc = Mock()
        req = SimpleNamespace(client=SimpleNamespace(host="198.51.100.42"), headers={})
        bg = BackgroundTasks()
        payload = ForgotPasswordRequest(email="a@example.com")

        for _ in range(5):
            resp = forgot_password(
                data=payload,
                request=req,  # type: ignore[arg-type]
                background_tasks=bg,
                auth_service=mock_auth_svc,
            )
            self.assertIn("hợp lệ", resp.message)

        with self.assertRaises(HTTPException) as ctx:
            forgot_password(
                data=payload,
                request=req,  # type: ignore[arg-type]
                background_tasks=bg,
                auth_service=mock_auth_svc,
            )
        self.assertEqual(ctx.exception.status_code, 429)
        self.assertIn("Retry-After", ctx.exception.headers or {})

    # ------------------------------------------------------------------
    # 6. Brute Force Lockout & Anti-Enumeration (Dummy Bcrypt + Unified 401)
    # ------------------------------------------------------------------
    def test_login_uses_dummy_bcrypt_for_missing_user_and_hides_locked_status(self) -> None:
        db = Mock()
        user_repo = Mock()
        user_repo.get_by_email.return_value = None

        service = AuthService(
            db=db,
            user_repo=user_repo,
            session_repo=Mock(),
            currency_repo=Mock(),
            reset_token_repo=Mock(),
            audit_repo=Mock(),
            email_service=Mock(),
        )
        req = SimpleNamespace(client=SimpleNamespace(host="203.0.113.9"), headers={})

        with patch("app.services.auth_service.verify_password", return_value=False) as mock_verify:
            with self.assertRaises(AuthenticationError) as ctx:
                service.login(LoginRequest(email="nobody@example.com", password="WrongPassword1!"), req)
            self.assertEqual(str(ctx.exception), "Invalid email or password")
            mock_verify.assert_called_once_with("WrongPassword1!", DUMMY_PASSWORD_HASH)

        # Permanently locked user also receives identical "Invalid email or password"
        locked_user = SimpleNamespace(
            id=self.user_id,
            email="locked@example.com",
            password_hash=hash_password("CorrectVault#2026"),
            status="locked",
            roles=[],
        )
        user_repo.get_by_email.return_value = locked_user
        with self.assertRaises(AuthenticationError) as ctx2:
            service.login(LoginRequest(email="locked@example.com", password="CorrectVault#2026"), req)
        self.assertEqual(str(ctx2.exception), "Invalid email or password")

    def test_brute_force_five_failures_locks_account_even_against_correct_sixth_attempt(self) -> None:
        real_hash = hash_password("CorrectVault#2026")
        user = SimpleNamespace(
            id=self.user_id,
            email="victim@example.com",
            password_hash=real_hash,
            status="active",
            last_login_at=None,
            roles=[SimpleNamespace(code="user")],
        )
        failed_events: list[str] = []

        db = Mock()
        user_repo = Mock()
        user_repo.get_by_email.return_value = user
        audit_repo = Mock()
        audit_repo.count_recent_failed_logins.side_effect = lambda uid, since: len(failed_events)

        def record_audit(**kwargs: object) -> None:
            if kwargs.get("action") == "LOGIN_FAILED":
                failed_events.append("LOGIN_FAILED")

        audit_repo.log.side_effect = record_audit
        email_service = Mock()

        service = AuthService(
            db=db,
            user_repo=user_repo,
            session_repo=Mock(),
            currency_repo=Mock(),
            reset_token_repo=Mock(),
            audit_repo=audit_repo,
            email_service=email_service,
        )
        req = SimpleNamespace(client=SimpleNamespace(host="203.0.113.20"), headers={})

        # 5 wrong attempts trigger temporary lockout + security alert email
        for _ in range(5):
            with self.assertRaises(AuthenticationError):
                service.login(LoginRequest(email="victim@example.com", password="WrongPassword1!"), req)

        self.assertEqual(len(failed_events), 5)
        email_service.send_account_locked_alert.assert_called_once()

        # 6th attempt with the CORRECT password is STILL blocked during lockout!
        with self.assertRaises(AuthenticationError):
            service.login(LoginRequest(email="victim@example.com", password="CorrectVault#2026"), req)

        # Simulate lockout window expiring (no failures in recent 15m window & RAM lockout cleared)
        rate_limiter.clear_lockout(f"login_lock:{self.user_id}")
        failed_events.clear()
        _, pair = service.login(
            LoginRequest(email="victim@example.com", password="CorrectVault#2026"), req
        )
        self.assertTrue(pair.access_token)

    # ------------------------------------------------------------------
    # 7. SMTP Email Dispatch, 120s Cooldown & Zero Plaintext Token Leak
    # ------------------------------------------------------------------
    def test_smtp_email_service_dispatches_via_starttls(self) -> None:
        smtp_mock = MagicMock()
        smtp_cm = MagicMock()
        smtp_cm.__enter__.return_value = smtp_mock

        with (
            patch("app.services.email_service.settings.smtp_enabled", True),
            patch("app.services.email_service.settings.smtp_host", "smtp.example.com"),
            patch("app.services.email_service.settings.smtp_port", 587),
            patch("app.services.email_service.settings.smtp_use_tls", True),
            patch("app.services.email_service.settings.smtp_username", "mailer@example.com"),
            patch("app.services.email_service.smtplib.SMTP", return_value=smtp_cm),
        ):
            svc = EmailService()
            sent = svc.send_password_reset_email("member@example.com", "secret-raw-token-123", 30)
            self.assertTrue(sent)
            smtp_mock.starttls.assert_called_once()
            smtp_mock.send_message.assert_called_once()
            sent_msg = smtp_mock.send_message.call_args.args[0]
            self.assertEqual(sent_msg["To"], "member@example.com")
            self.assertIn("reset-password?token=secret-raw-token-123", sent_msg.get_body("plain").get_content())

    def test_forgot_password_enforces_cooldown_and_never_logs_raw_token(self) -> None:
        user = SimpleNamespace(id=self.user_id, email="member@example.com", status="active")
        db = Mock()
        user_repo = Mock()
        user_repo.get_by_email.return_value = user
        reset_repo = Mock()
        email_service = Mock()

        service = AuthService(
            db=db,
            user_repo=user_repo,
            session_repo=Mock(),
            currency_repo=Mock(),
            reset_token_repo=reset_repo,
            audit_repo=Mock(),
            email_service=email_service,
        )
        req = SimpleNamespace(client=SimpleNamespace(host="198.51.100.1"), headers={})

        # 1. Cooldown active -> does NOT revoke previous valid token or send duplicate email
        reset_repo.has_recent_active_token.return_value = True
        service.request_password_reset("member@example.com", req)
        reset_repo.revoke_active_for_user.assert_not_called()
        reset_repo.create.assert_not_called()
        email_service.send_password_reset_email.assert_not_called()

        # 2. Cooldown inactive + debug=True -> sends email, NEVER logs raw token
        reset_repo.has_recent_active_token.return_value = False
        with (
            patch("app.services.auth_service.settings.debug", True),
            patch("app.services.auth_service.secrets.token_urlsafe", return_value="SUPER_SECRET_RAW_TOKEN"),
            self.assertNoLogs("app.services.auth_service", level="INFO"),
        ):
            service.request_password_reset("member@example.com", req)

        reset_repo.create.assert_called_once()
        email_service.send_password_reset_email.assert_called_once_with(
            "member@example.com", "SUPER_SECRET_RAW_TOKEN", 30
        )

    # ------------------------------------------------------------------
    # 8. HTTP Security Headers & Unsafe XML Entity Rejection
    # ------------------------------------------------------------------
    def test_security_headers_and_no_store_cache_applied_and_xxe_rejected(self) -> None:
        async def ok_next(_req):
            return Response(content="ok")

        health_req = SimpleNamespace(url=SimpleNamespace(path="/health"))
        health_resp = _drive_sync_coroutine(
            security_headers_middleware(health_req, ok_next)  # type: ignore[arg-type]
        )
        self.assertEqual(health_resp.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(health_resp.headers.get("X-Frame-Options"), "DENY")
        self.assertEqual(health_resp.headers.get("Referrer-Policy"), "no-referrer")
        self.assertIsNone(health_resp.headers.get("Cache-Control"))

        auth_req = SimpleNamespace(url=SimpleNamespace(path="/api/v1/auth/login"))
        auth_resp = _drive_sync_coroutine(
            security_headers_middleware(auth_req, ok_next)  # type: ignore[arg-type]
        )
        self.assertEqual(auth_resp.headers.get("Cache-Control"), "no-store")
        self.assertEqual(auth_resp.headers.get("Pragma"), "no-cache")

        # Unsafe DOCTYPE/ENTITY XML payload must be rejected before parsing
        malicious_xml = (
            b'<?xml version="1.0"?>'
            b'<!DOCTYPE lolz [<!ENTITY lol "lol">]>'
            b"<ExrateList><DateTime>10/18/2026 2:12:11 PM</DateTime></ExrateList>"
        )
        with self.assertRaises(ValueError):
            _parse_vcb_rates(malicious_xml)

    def test_username_rejects_symbol_only_and_login_supports_username(self) -> None:
        from pydantic import ValidationError
        from app.schemas.user import UserCreate

        for bad_username in ("___", "---", "..."):
            with self.assertRaises(ValidationError):
                UserCreate(
                    email="valid@example.com",
                    username=bad_username,
                    password="ValidVault#2026",
                )

        user_repo = Mock()
        audit_repo = Mock()
        audit_repo.count_recent_failed_logins.return_value = 0

        user = SimpleNamespace(
            id=self.user_id,
            email="alice@example.com",
            username="alice_01",
            password_hash=hash_password("ValidVault#2026"),
            status="active",
            last_login_at=None,
            roles=[SimpleNamespace(code="user")],
        )
        user_repo.get_by_username.return_value = user
        service = AuthService(
            db=Mock(),
            user_repo=user_repo,
            session_repo=Mock(),
            currency_repo=Mock(),
            reset_token_repo=Mock(),
            audit_repo=audit_repo,
            email_service=Mock(),
        )
        rate_limiter.clear_lockout(f"login_lock:{self.user_id}")
        req = SimpleNamespace(client=SimpleNamespace(host="198.51.100.77"), headers={})

        logged_in_user, pair = service.login(
            LoginRequest(email="alice_01", password="ValidVault#2026"), req
        )
        self.assertEqual(logged_in_user.id, self.user_id)
        self.assertTrue(pair.access_token)
        user_repo.get_by_username.assert_called_once_with("alice_01", load_roles=True)


if __name__ == "__main__":
    unittest.main()
