"""CLI utility to bootstrap and manage administrator accounts.

Usage (from backend/ directory):
    python -m scripts.manage_admin list
    python -m scripts.manage_admin promote --email admin@example.com
    python -m scripts.manage_admin demote --email admin@example.com
    python -m scripts.manage_admin create --email admin@example.com --username superadmin
"""

from __future__ import annotations

import argparse
import getpass
import os
import sys
from pathlib import Path

from pydantic import ValidationError
from sqlalchemy.orm import Session

# Allow running both via `python -m scripts.manage_admin` and `python backend/scripts/manage_admin.py`
_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.core.database import SessionLocal  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.user import User  # noqa: E402
from app.repositories import (  # noqa: E402
    AuditLogRepository,
    CurrencyRepository,
    UserRepository,
    UserSessionRepository,
)
from app.schemas.user import UserCreate  # noqa: E402


def _resolve_user(user_repo: UserRepository, email: str | None, username: str | None) -> User | None:
    if email:
        return user_repo.get_by_email(email.strip().lower(), load_roles=True)
    if username:
        return user_repo.get_by_username(username.strip(), load_roles=True)
    return None


def _require_roles(user_repo: UserRepository):
    user_role = user_repo.get_role_by_code("user")
    admin_role = user_repo.get_role_by_code("admin")
    if user_role is None or admin_role is None:
        raise RuntimeError("Required roles ('user', 'admin') are missing. Run `alembic upgrade head` first.")
    return user_role, admin_role


def promote_admin(db: Session, *, email: str | None = None, username: str | None = None) -> User:
    user_repo = UserRepository(db)
    audit_repo = AuditLogRepository(db)
    user_role, admin_role = _require_roles(user_repo)

    user = _resolve_user(user_repo, email, username)
    if user is None:
        raise ValueError("Target user not found")

    old_roles = sorted({role.code for role in user.roles})
    changed = False
    if "user" not in old_roles:
        user.roles.append(user_role)
        changed = True
    if "admin" not in old_roles:
        user.roles.append(admin_role)
        changed = True

    if changed:
        new_roles = sorted({role.code for role in user.roles})
        audit_repo.log(
            action="ADMIN_BOOTSTRAPPED_PROMOTE",
            entity_type="user",
            actor_id=None,
            entity_id=str(user.id),
            changes={"old_roles": old_roles, "new_roles": new_roles, "via": "cli"},
        )
        db.commit()
        db.refresh(user)
    return user


def demote_admin(db: Session, *, email: str | None = None, username: str | None = None) -> tuple[User, int]:
    user_repo = UserRepository(db)
    session_repo = UserSessionRepository(db)
    audit_repo = AuditLogRepository(db)
    user_role, _ = _require_roles(user_repo)

    user = _resolve_user(user_repo, email, username)
    if user is None:
        raise ValueError("Target user not found")

    old_roles = sorted({role.code for role in user.roles})
    if "admin" not in old_roles:
        return user, 0

    if user.status == "active" and user_repo.count_active_admins() <= 1:
        raise RuntimeError("Cannot demote the last active administrator")

    user.roles = [role for role in user.roles if role.code != "admin"]
    if not any(role.code == "user" for role in user.roles):
        user.roles.append(user_role)

    revoked_sessions = session_repo.revoke_all_by_user_id(user.id)
    new_roles = sorted({role.code for role in user.roles})
    audit_repo.log(
        action="ADMIN_BOOTSTRAPPED_DEMOTE",
        entity_type="user",
        actor_id=None,
        entity_id=str(user.id),
        changes={
            "old_roles": old_roles,
            "new_roles": new_roles,
            "revoked_sessions": revoked_sessions,
            "via": "cli",
        },
    )
    db.commit()
    db.refresh(user)
    return user, revoked_sessions


def create_admin(
    db: Session,
    *,
    email: str,
    username: str,
    password: str,
    full_name: str | None = None,
    default_currency: str = "VND",
) -> User:
    payload = UserCreate(
        email=email,
        username=username,
        password=password,
        full_name=full_name,
        default_currency=default_currency,
    )

    user_repo = UserRepository(db)
    currency_repo = CurrencyRepository(db)
    audit_repo = AuditLogRepository(db)
    user_role, admin_role = _require_roles(user_repo)

    if not currency_repo.exists(payload.default_currency):
        raise ValueError(f"Unsupported currency: {payload.default_currency}")
    if user_repo.exists_by_email(str(payload.email)):
        raise ValueError(f"Email already exists: {payload.email}")
    if user_repo.exists_by_username(payload.username):
        raise ValueError(f"Username already exists: {payload.username}")

    user = User(
        email=str(payload.email),
        username=payload.username,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
        default_currency=payload.default_currency,
        status="active",
    )
    user_repo.create(user, role=user_role)
    user.roles.append(admin_role)
    db.flush()

    audit_repo.log(
        action="ADMIN_BOOTSTRAPPED_CREATE",
        entity_type="user",
        actor_id=None,
        entity_id=str(user.id),
        changes={"roles": ["admin", "user"], "via": "cli"},
    )
    db.commit()
    db.refresh(user)
    return user


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Bootstrap and manage Personal Finance administrator accounts.")
    subparsers = parser.add_subparsers(dest="command", required=True)

    subparsers.add_parser("list", help="List all accounts that have the admin role")

    for cmd, help_text in (
        ("promote", "Grant admin role to an existing user"),
        ("demote", "Remove admin role from an existing user"),
    ):
        sub = subparsers.add_parser(cmd, help=help_text)
        group = sub.add_mutually_exclusive_group(required=True)
        group.add_argument("--email", help="User email address")
        group.add_argument("--username", help="User username")

    create_parser = subparsers.add_parser("create", help="Create a brand-new administrator account")
    create_parser.add_argument("--email", required=True, help="Admin email address")
    create_parser.add_argument("--username", required=True, help="Admin username")
    create_parser.add_argument("--full-name", default=None, help="Full display name")
    create_parser.add_argument("--currency", default="VND", help="Default ISO-4217 currency (default: VND)")
    create_parser.add_argument(
        "--password-env",
        default=None,
        help="Read password from the given environment variable instead of interactive prompt",
    )

    return parser


def _prompt_password(password_env: str | None) -> str:
    if password_env:
        value = os.environ.get(password_env)
        if not value:
            raise ValueError(f"Environment variable '{password_env}' is empty or not set")
        return value
    pwd = getpass.getpass("Password: ")
    confirm = getpass.getpass("Confirm password: ")
    if pwd != confirm:
        raise ValueError("Passwords do not match")
    return pwd


def main(argv: list[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)

    try:
        with SessionLocal() as db:
            if args.command == "list":
                user_repo = UserRepository(db)
                admins, total = user_repo.list_users(role="admin", offset=0, limit=100)
                if total == 0:
                    print("No administrator accounts found.")
                    return 0
                print(f"Found {total} administrator account(s):")
                for admin in admins:
                    roles_str = ", ".join(sorted(r.code for r in admin.roles))
                    print(
                        f"  - {admin.email} (username={admin.username}, status={admin.status}, "
                        f"roles=[{roles_str}], last_login={admin.last_login_at})"
                    )
                return 0

            if args.command == "promote":
                user = promote_admin(db, email=args.email, username=args.username)
                roles_str = ", ".join(sorted(r.code for r in user.roles))
                print(f"OK: {user.email} (username={user.username}) now has roles: [{roles_str}]")
                return 0

            if args.command == "demote":
                user, revoked = demote_admin(db, email=args.email, username=args.username)
                roles_str = ", ".join(sorted(r.code for r in user.roles))
                print(
                    f"OK: {user.email} (username={user.username}) now has roles: [{roles_str}] "
                    f"(revoked_sessions={revoked})"
                )
                return 0

            if args.command == "create":
                password = _prompt_password(args.password_env)
                user = create_admin(
                    db,
                    email=args.email,
                    username=args.username,
                    password=password,
                    full_name=args.full_name,
                    default_currency=args.currency,
                )
                print(f"OK: Created admin account {user.email} (username={user.username}, id={user.id})")
                return 0
    except (ValueError, RuntimeError, ValidationError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
