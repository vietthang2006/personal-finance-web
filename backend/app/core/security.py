import hashlib
import re
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

import bcrypt
import jwt

from app.core.config import settings


class InvalidTokenError(ValueError):
    pass


# Precomputed once at import time to equalize CPU timing when login email does not exist
DUMMY_PASSWORD_HASH: str = bcrypt.hashpw(
    b"timing-equalizer-dummy-secret-key", bcrypt.gensalt()
).decode("ascii")

COMMON_WEAK_PASSWORDS = frozenset(
    {
        "password",
        "password1",
        "password1!",
        "password123",
        "password123!",
        "p@ssw0rd",
        "p@ssword1",
        "p@ssw0rd123",
        "qwerty123",
        "qwerty123!",
        "qwertyuiop1!",
        "admin123",
        "admin123!",
        "admin@123",
        "welcome1",
        "welcome1!",
        "welcome123!",
        "12345678",
        "12345678a!",
        "12345678aa!",
        "letmein1!",
        "iloveyou1!",
        "abcd1234!",
    }
)
_REPEATED_CHAR_RE = re.compile(r"(.)\1{3,}")


def validate_password_bytes(password: str) -> str:
    if len(password.encode("utf-8")) > 72:
        raise ValueError("Password must be at most 72 UTF-8 bytes")
    if any(ord(ch) < 32 or ord(ch) == 127 for ch in password):
        raise ValueError("Password must not contain control characters")
    return password


def validate_password_strength(
    password: str,
    *,
    email: str | None = None,
    username: str | None = None,
) -> str:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long")
    validate_password_bytes(password)

    if not any("A" <= ch <= "Z" for ch in password):
        raise ValueError("Password must contain at least one uppercase letter")
    if not any("a" <= ch <= "z" for ch in password):
        raise ValueError("Password must contain at least one lowercase letter")
    if not any("0" <= ch <= "9" for ch in password):
        raise ValueError("Password must contain at least one digit")
    if not any(not ch.isalnum() and not ch.isspace() for ch in password):
        raise ValueError("Password must contain at least one special character")

    if _REPEATED_CHAR_RE.search(password):
        raise ValueError("Password must not contain 4 or more identical consecutive characters")

    lowered = password.strip().lower()
    if lowered in COMMON_WEAK_PASSWORDS:
        raise ValueError("Password is too common and easily guessable")

    if username:
        clean_user = username.strip().lower()
        if len(clean_user) >= 3 and clean_user in lowered:
            raise ValueError("Password must not contain username")

    if email:
        local_part = email.strip().lower().split("@", 1)[0]
        if len(local_part) >= 3 and local_part in lowered:
            raise ValueError("Password must not contain email identifier")

    return password


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("ascii")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("ascii"))
    except (ValueError, TypeError):
        return False


def hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def hash_password_reset_token(token: str) -> str:
    return hash_refresh_token(token)


def create_access_token(
    user_id: UUID,
    roles: list[str],
    session_id: UUID | None = None,
) -> str:
    now = datetime.now(timezone.utc)
    payload: dict[str, object] = {
        "sub": str(user_id),
        "roles": roles,
        "type": "access",
        "jti": secrets.token_urlsafe(16),
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }
    if session_id is not None:
        payload["sid"] = str(session_id)
    return jwt.encode(payload, settings.secret_key.get_secret_value(), algorithm=settings.algorithm)


def create_refresh_token(user_id: UUID, session_id: UUID, expires_at: datetime) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "sid": str(session_id),
        "type": "refresh",
        "jti": secrets.token_urlsafe(24),
        "iat": now,
        "exp": expires_at,
    }
    return jwt.encode(payload, settings.secret_key.get_secret_value(), algorithm=settings.algorithm)


def decode_token(token: str, expected_type: str) -> dict[str, object]:
    try:
        required_claims = ["exp", "sub", "type"]
        if expected_type in ("access", "refresh"):
            required_claims.append("sid")
        payload = jwt.decode(
            token,
            settings.secret_key.get_secret_value(),
            algorithms=[settings.algorithm],
            options={"require": required_claims},
        )
        if payload.get("type") != expected_type:
            raise InvalidTokenError("Invalid token type")
        UUID(str(payload["sub"]))
        if "sid" in payload:
            UUID(str(payload["sid"]))
        return payload
    except (jwt.InvalidTokenError, KeyError, ValueError, TypeError) as exc:
        raise InvalidTokenError("Invalid or expired token") from exc
