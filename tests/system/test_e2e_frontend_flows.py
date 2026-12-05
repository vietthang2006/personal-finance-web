from __future__ import annotations

import os
from pathlib import Path
import re
import shutil
import subprocess

import pytest

from app.main import app as fastapi_app

ROOT_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIR = ROOT_DIR / "frontend"

pytestmark = [pytest.mark.system, pytest.mark.frontend]


def _run_npm(args: list[str]) -> subprocess.CompletedProcess[str]:
    npm_bin = shutil.which("npm.cmd" if os.name == "nt" else "npm") or "npm"
    return subprocess.run(
        [npm_bin, *args],
        cwd=FRONTEND_DIR,
        capture_output=True,
        text=True,
        timeout=120,
    )


def test_frontend_api_paths_match_backend_openapi_routes() -> None:
    """
    System Contract Check: Every literal API path called inside `frontend/src/features/*/api.js`
    must correspond to an existing route in FastAPI's `/api/v1` OpenAPI schema.
    """
    openapi_paths = set(fastapi_app.openapi()["paths"].keys())
    # Normalize OpenAPI dynamic segments `{param}` -> `{}`
    normalized_be = {
        re.sub(r"\{[^}]+\}", "{}", path.removeprefix("/api/v1"))
        for path in openapi_paths
        if path.startswith("/api/v1")
    }

    api_files = list((FRONTEND_DIR / "src" / "features").glob("*/api.js"))
    assert api_files, "No frontend feature api.js files found"

    mismatches: list[str] = []
    # Match `/auth/login`, `/accounts/${id}/archive`, `/budgets/${budgetId}/categories/${catId}`, etc.
    path_pat = re.compile(r"""[`"'](/[a-z][a-z0-9_-]*(?:/(?:\$\{[^}]+\}|[a-z0-9_-]+))*)[`"'\?]""")
    for api_file in api_files:
        text = api_file.read_text(encoding="utf-8")
        for match in path_pat.finditer(text):
            raw_path = match.group(1)
            norm = re.sub(r"\$\{[^}]+\}", "{}", raw_path)
            if norm not in normalized_be:
                mismatches.append(f"{api_file.relative_to(ROOT_DIR)}: {raw_path} (normalized: {norm})")

    assert not mismatches, "Frontend calls routes missing from backend OpenAPI:\n" + "\n".join(mismatches)


@pytest.mark.pentest_06
def test_frontend_eslint_passes() -> None:
    """Runs real `npm run lint` across frontend codebase."""
    assert (FRONTEND_DIR / "node_modules").exists(), (
        "FE-ENV-MISSING: frontend/node_modules is not installed (run `cd frontend && npm install`)."
    )
    proc = _run_npm(["run", "lint"])
    assert proc.returncode == 0, f"npm run lint failed:\n{proc.stdout}\n{proc.stderr}"


def test_frontend_vite_production_build_succeeds() -> None:
    """Runs real `npm run build` to verify frontend bundles cleanly with zero compilation errors."""
    assert (FRONTEND_DIR / "node_modules").exists(), (
        "FE-ENV-MISSING: frontend/node_modules is not installed (run `cd frontend && npm install`)."
    )
    proc = _run_npm(["run", "build"])
    assert proc.returncode == 0, f"npm run build failed:\n{proc.stdout}\n{proc.stderr}"


@pytest.mark.frontend_gap
def test_frontend_browser_e2e_suite_configured() -> None:
    """Verifies a browser E2E runner (Playwright/Cypress) exists for full FE+BE UI flows."""
    pkg = (FRONTEND_DIR / "package.json").read_text(encoding="utf-8")
    assert "@playwright/test" in pkg or "cypress" in pkg, (
        "FE-GAP-07: No browser E2E framework (@playwright/test or cypress) installed/configured in frontend/package.json."
    )
