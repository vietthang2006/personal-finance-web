import json
from pathlib import Path
import re

import pytest

from tests.helpers import frontend_source_files

ROOT_DIR = Path(__file__).resolve().parents[3]
FRONTEND_DIR = ROOT_DIR / "frontend"

pytestmark = [pytest.mark.unit, pytest.mark.frontend]


def _read_src(rel_path: str) -> str:
    path = FRONTEND_DIR / rel_path
    assert path.exists(), f"Missing frontend file: {rel_path}"
    return path.read_text(encoding="utf-8")


@pytest.mark.pentest_13
@pytest.mark.owasp_a07
@pytest.mark.frontend_gap
def test_frontend_client_captures_retry_after_on_429() -> None:
    """
    PR fix/backend-security-hardening requirement #1:
    Frontend API client must read exposed `Retry-After` header on HTTP 429
    so login/register/forgot/reset/password-change screens can show cooldown.
    """
    client_src = _read_src("src/shared/api/client.js")
    assert "Retry-After" in client_src or "retry-after" in client_src.lower(), (
        "FE-GAP-01: frontend/src/shared/api/client.js does not read `Retry-After` header on 429 responses."
    )


@pytest.mark.pentest_02
@pytest.mark.owasp_a07
@pytest.mark.frontend_gap
def test_frontend_password_validator_matches_backend_complexity_policy() -> None:
    """
    PR fix/backend-security-hardening requirement #2:
    Frontend passwordError() must match backend validate_password_strength()
    (uppercase, lowercase, digit, special char, <= 72 UTF-8 bytes).
    """
    validators_src = _read_src("src/shared/lib/validators.js")
    match = re.search(r"export\s+function\s+passwordError\b[\s\S]*?\n\}", validators_src)
    assert match is not None, "Could not locate export function passwordError in validators.js"
    pwd_fn = match.group(0)
    assert re.search(r"A-Z", pwd_fn) and re.search(r"a-z", pwd_fn), (
        "FE-GAP-02: passwordError() in frontend/src/shared/lib/validators.js is missing uppercase/lowercase validation."
    )
    assert re.search(r"0-9|\\d", pwd_fn), (
        "FE-GAP-02: passwordError() in frontend/src/shared/lib/validators.js is missing digit requirement."
    )
    assert re.search(r"/[^/]*(\^a-zA-Z0-9|\\W|!@#\$%\^&\*)", pwd_fn), (
        "FE-GAP-02: passwordError() in frontend/src/shared/lib/validators.js is missing special character regex validation."
    )
    assert re.search(r"TextEncoder\b[\s\S]*72|utf.?8[\s\S]*72", pwd_fn, re.IGNORECASE), (
        "FE-GAP-02: passwordError() in frontend/src/shared/lib/validators.js is missing <= 72 UTF-8 byte validation."
    )


@pytest.mark.pentest_03
@pytest.mark.pentest_13
@pytest.mark.owasp_a01
@pytest.mark.frontend_gap
def test_frontend_exchange_rate_sync_restricted_to_admin_role() -> None:
    """
    PR fix/backend-security-hardening requirement #3:
    POST /api/v1/exchange-rates/sync requires admin role; UI must hide/disable Sync button for non-admins.
    """
    modal_src = _read_src("src/features/accounts/components/ExchangeRateModal.jsx")
    page_src = _read_src("src/features/accounts/pages/AccountsPage.jsx")
    combined = f"{modal_src}\n{page_src}"
    role_check = re.search(r"\broles\??\.includes\(\s*['\"]admin['\"]\s*\)|\bisAdmin\b", combined)
    assert role_check is not None, (
        "FE-GAP-03: ExchangeRateModal.jsx / AccountsPage.jsx expose VCB sync action to non-admin users without checking `user.roles` for 'admin'."
    )


@pytest.mark.pentest_03
@pytest.mark.owasp_a01
@pytest.mark.frontend_gap
def test_frontend_subcategory_controls_guard_system_items() -> None:
    """
    PR fix/backend-security-hardening requirement #4:
    System subcategories have `user_id === null` and return 403 on PATCH;
    CategoriesTab.jsx must check `subcategory.user_id !== null` before rendering edit/hide actions.
    """
    categories_src = _read_src("src/features/transactions/components/CategoriesTab.jsx")
    match = re.search(
        r"function\s+SubcategoryItem\b[\s\S]*?(?=\n(?:export\s+)?function\s+|\Z)",
        categories_src,
    )
    assert match is not None, "Could not locate SubcategoryItem component in CategoriesTab.jsx"
    sub_block = match.group(0)
    assert re.search(r"\b(?:subcategory|sub)\.user_id\b", sub_block), (
        "FE-GAP-04: SubcategoryItem in CategoriesTab.jsx does not check `subcategory.user_id !== null` to disable edit/hide on system subcategories."
    )


@pytest.mark.pentest_07
@pytest.mark.pentest_18
@pytest.mark.owasp_a06
def test_frontend_attachment_upload_validates_type_and_10mb_limit() -> None:
    """
    PR fix/backend-security-hardening requirement #5:
    Frontend attachment UI must allow only JPG/PNG/PDF up to 10MB and handle 413/422 errors.
    """
    detail_src = _read_src("src/features/transactions/components/TransactionDetailModal.jsx")
    constants_src = _read_src("src/features/transactions/constants.js")
    errors_src = _read_src("src/features/transactions/errorMessages.js")

    assert 'accept=".jpg,.jpeg,.png,.pdf"' in detail_src
    assert "ALLOWED_ATTACHMENT_TYPES" in detail_src
    assert "MAX_ATTACHMENT_SIZE_BYTES" in detail_src
    assert "10 * 1024 * 1024" in constants_src
    assert "413" in errors_src and "422" in errors_src


@pytest.mark.pentest_14
@pytest.mark.owasp_a07
@pytest.mark.frontend_gap
def test_frontend_does_not_store_auth_tokens_in_local_storage() -> None:
    """
    Pentest #14 (Client-side Security / Web Storage):
    Storing long-lived JWT/refresh tokens in window.localStorage exposes them to any XSS payload;
    httpOnly cookies or memory-only access tokens are required for strict compliance.
    """
    storage_src = _read_src("src/shared/lib/tokenStorage.js")
    assert "localStorage" not in storage_src, (
        "FE-GAP-05 / PENTEST-14: tokenStorage.js persists access/refresh tokens in `localStorage`."
    )


@pytest.mark.pentest_06
@pytest.mark.owasp_a05
def test_frontend_avoids_unsafe_dom_sinks() -> None:
    """Pentest #6 (XSS): Frontend source must not contain dangerouslySetInnerHTML, eval, or innerHTML sinks."""
    dangerous_patterns = [
        re.compile(r"\bdangerouslySetInnerHTML\b"),
        re.compile(r"\beval\s*\("),
        re.compile(r"\bnew\s+Function\s*\("),
        re.compile(r"\.innerHTML\s*="),
        re.compile(r"document\.write\s*\("),
    ]
    findings: list[str] = []
    for js_file in frontend_source_files():
        text = js_file.read_text(encoding="utf-8")
        for pat in dangerous_patterns:
            if pat.search(text):
                findings.append(f"{js_file.relative_to(ROOT_DIR)}: matched {pat.pattern}")
    assert not findings, "Unsafe DOM/XSS sinks detected:\n" + "\n".join(findings)


@pytest.mark.frontend_gap
def test_frontend_has_automated_test_runner_configured() -> None:
    """Verifies frontend/package.json declares an automated test runner (Vitest/Jest/Playwright)."""
    pkg = json.loads((FRONTEND_DIR / "package.json").read_text(encoding="utf-8"))
    scripts = pkg.get("scripts", {})
    deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
    assert "test" in scripts or any(k in deps for k in ("vitest", "jest", "@playwright/test")), (
        "FE-GAP-06: frontend/package.json has no automated test script or JS/E2E test runner (vitest/playwright)."
    )
