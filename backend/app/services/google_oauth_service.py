from dataclasses import dataclass
import logging
import time
from typing import Any

import httpx

from app.core.config import settings


logger = logging.getLogger(__name__)

GOOGLE_ISSUERS = frozenset({"accounts.google.com", "https://accounts.google.com"})
GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"
CLOCK_SKEW_SECONDS = 10


class GoogleOAuthError(Exception):
    """Raised when a Google ID token cannot be verified or fails security checks."""


class GoogleOAuthNotConfiguredError(GoogleOAuthError):
    """Raised when Google OAuth is disabled or GOOGLE_CLIENT_ID is missing."""


@dataclass(frozen=True, slots=True)
class GoogleUserInfo:
    sub: str
    email: str
    email_verified: bool
    full_name: str | None = None
    avatar_url: str | None = None


class GoogleOAuthService:
    """
    Verifies Google Identity Services (OIDC) ID tokens.

    Uses `google-auth` local RS256 JWKS verification when installed, and falls back
    to Google's official HTTPS tokeninfo verification endpoint via `httpx`.
    Enforces strict audience (`aud`), issuer (`iss`), expiration (`exp`), and
    verified email (`email_verified`) checks on every token.
    """

    def verify_id_token(self, id_token: str) -> GoogleUserInfo:
        client_id = (settings.google_client_id or "").strip()
        if not settings.google_oauth_enabled or not client_id:
            raise GoogleOAuthNotConfiguredError("Google OAuth login is not enabled")

        token = id_token.strip()
        if not token:
            raise GoogleOAuthError("Google ID token is required")

        claims = self._verify_and_extract_claims(token, client_id)
        return self._validate_claims(claims, client_id)

    def _verify_and_extract_claims(self, token: str, client_id: str) -> dict[str, Any]:
        # Prefer local RS256 verification via google-auth when available
        try:
            from google.auth.transport import requests as google_requests  # type: ignore[import-not-found]
            from google.oauth2 import id_token as google_id_token  # type: ignore[import-not-found]
        except ImportError:
            return self._verify_via_tokeninfo(token)

        try:
            claims = google_id_token.verify_oauth2_token(
                token,
                google_requests.Request(),
                audience=client_id,
                clock_skew_in_seconds=CLOCK_SKEW_SECONDS,
            )
        except Exception as exc:
            logger.warning("Google ID token local RS256 verification failed: %s", type(exc).__name__)
            raise GoogleOAuthError("Invalid or expired Google ID token") from exc

        if not isinstance(claims, dict):
            raise GoogleOAuthError("Invalid Google ID token payload")
        return claims

    def _verify_via_tokeninfo(self, token: str) -> dict[str, Any]:
        try:
            response = httpx.get(
                GOOGLE_TOKENINFO_URL,
                params={"id_token": token},
                timeout=settings.google_oauth_timeout_seconds,
            )
        except httpx.HTTPError as exc:
            logger.warning("Google tokeninfo request failed: %s", type(exc).__name__)
            raise GoogleOAuthError("Unable to verify Google ID token") from exc

        if response.status_code != 200:
            raise GoogleOAuthError("Invalid or expired Google ID token")

        try:
            claims = response.json()
        except ValueError as exc:
            raise GoogleOAuthError("Invalid Google tokeninfo response") from exc

        if not isinstance(claims, dict):
            raise GoogleOAuthError("Invalid Google ID token payload")
        return claims

    def _validate_claims(self, claims: dict[str, Any], expected_client_id: str) -> GoogleUserInfo:
        issuer = str(claims.get("iss") or "").strip()
        if issuer not in GOOGLE_ISSUERS:
            raise GoogleOAuthError("Invalid Google token issuer")

        audience = str(claims.get("aud") or "").strip()
        if audience != expected_client_id:
            raise GoogleOAuthError("Google token audience mismatch")

        raw_exp = claims.get("exp")
        try:
            exp_ts = int(raw_exp)
        except (TypeError, ValueError) as exc:
            raise GoogleOAuthError("Invalid Google token expiration") from exc
        if exp_ts + CLOCK_SKEW_SECONDS < int(time.time()):
            raise GoogleOAuthError("Google ID token has expired")

        raw_verified = claims.get("email_verified")
        email_verified = (
            raw_verified is True
            or (isinstance(raw_verified, str) and raw_verified.strip().lower() == "true")
        )
        if not email_verified:
            raise GoogleOAuthError("Google account email is not verified")

        sub = str(claims.get("sub") or "").strip()
        if not sub or len(sub) > 255:
            raise GoogleOAuthError("Invalid Google subject identifier")

        email = str(claims.get("email") or "").strip().lower()
        if not email or "@" not in email or len(email) > 255:
            raise GoogleOAuthError("Invalid Google account email")

        raw_name = claims.get("name")
        full_name = str(raw_name).strip()[:150] if isinstance(raw_name, str) and raw_name.strip() else None

        raw_picture = claims.get("picture")
        avatar_url: str | None = None
        if isinstance(raw_picture, str):
            pic = raw_picture.strip()
            if pic.startswith("https://") and len(pic) <= 500:
                avatar_url = pic

        return GoogleUserInfo(
            sub=sub,
            email=email,
            email_verified=True,
            full_name=full_name,
            avatar_url=avatar_url,
        )
