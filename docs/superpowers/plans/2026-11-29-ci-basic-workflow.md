# Basic Fast CI (`.github/workflows/ci-basic.yml` Single-File) Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a **single, self-contained** GitHub Actions workflow file (`.github/workflows/ci-basic.yml`) on `origin/develop` that rapidly (~2–5 min) validates Pull Requests into `develop` — specifically `origin/feat/redesign-ui-v3 -> origin/develop` and `origin/fix/backend-security-hardening -> origin/develop` — completely independent of `test/qa-automation` and `security-qa-ci.yml`.

**Architecture:** Three parallel, read-only jobs (`Gitleaks Secret Scan`, `Backend Unit Tests`, `Frontend Lint & Build`) inside **one** file `.github/workflows/ci-basic.yml`, triggered on `pull_request` (`branches: [develop]`) and `push` (`branches: [develop]`). Every job self-adapts to branch differences (BE-only branch vs fullstack branch vs unified `tests/` after future `test/qa-automation` merge) and never uses job-level `Skipped` states, keeping `develop` Branch Protection fast and deadlock-free.

**Tech Stack:** GitHub Actions, Gitleaks (`gitleaks/gitleaks-action@v2`), Python 3.12 (`pytest==8.4.2`, `flake8==7.5.0`, `compileall`), Node 22 (`npm ci`, ESLint, Vite build).

---

## Global Constraints

- **Single deliverable on `develop`:** Only `.github/workflows/ci-basic.yml` needs to be added to `origin/develop` (no dependency on `.gitleaks.toml`, `pyproject.toml`, `requirements-dev.txt`, or `tests/` existing on `develop` yet).
- **Independent of `test/qa-automation`:** No PostgreSQL container, no Alembic/integration DB suite, no Semgrep, no `frontend_gap` suite, and no Docker Compose validation (no `docker-compose.yml`/`Dockerfile` exists yet on target branches).
- **SLA ~2–5 minutes:** Parallel execution with `timeout-minutes: 5` (`secret-scan`) and `10` (`unit-tests`, `frontend-lint-build`), plus pip/npm caching.
- **Security hygiene:** `permissions: { contents: read }`, `persist-credentials: false`, `pull_request` trigger only (never `pull_request_target`), non-secret dummy `SECRET_KEY` injected only into unit test runtime.
- **Stable Branch Protection Check Names on `develop`:**
  1. `Gitleaks Secret Scan`
  2. `Backend Unit Tests`
  3. `Frontend Lint & Build`

## Review Focus (Verified Against Real Branch Layouts)

1. **`origin/develop` baseline only contains `README.md` and `requirements.txt`:** `ci-basic.yml` must tolerate empty `develop` pushes (`mode == 'none'`) so initial workflow push to `develop` turns green and registers all 3 Required Checks immediately.
2. **PR 1 (`origin/fix/backend-security-hardening -> develop`) has NO `frontend/` directory:** Job `Frontend Lint & Build` must run and exit 0 cleanly when `frontend/package.json` is missing (avoiding `Skipped` status from job-level `if:` or workflow `paths:` filters, which would block Required Checks), and fail explicitly if `frontend/package.json` exists without `frontend/package-lock.json`.
3. **PR 1 (`fix/backend-security-hardening`) & PR 2 (`feat/redesign-ui-v3`) use `backend/tests/` (`unittest`), not root `tests/` or `pyproject.toml`, and `requirements.txt` lacks `pytest`:** Job `Backend Unit Tests` must auto-install `pytest==8.4.2` + `flake8==7.5.0` fallback and route:
   - `unified` (`pyproject.toml` + `tests/unit` present) → `pytest -m "unit and not frontend_gap" -v`
   - `legacy` (`backend/tests` present) → `PYTHONPATH=backend pytest backend/tests -v`
   - `none` → exit 0 cleanly.
4. **False-positive Gitleaks alerts on `.env.example` & test dummy keys without `.gitleaks.toml`:** `secret-scan` auto-uses `.gitleaks.toml` when present in repo, or generates a temporary allowlist file `.gitleaks.basic.toml` inside `$GITHUB_WORKSPACE` (removed via `if: always()`) covering `^backend/\.env\.example$` and known synthetic placeholders in `backend/tests/identity/test_auth_security_hardening.py` and `backend/app/core/security.py`.
5. **Pre-existing open PRs on GitHub:** Any PR opened *before* `.github/workflows/ci-basic.yml` is pushed to `develop` needs **Update branch** (or a new commit / Close-Reopen) and zero merge conflicts on `README.md`/`requirements.txt` for `pull_request` to run.

---

## File Structure

- Create (on `origin/develop`): `.github/workflows/ci-basic.yml` — Complete standalone CI workflow specification below.

---

### Task 1: Author `.github/workflows/ci-basic.yml` (Single Self-Contained Workflow)

**Files:**
- Create: `.github/workflows/ci-basic.yml`

- [ ] **Step 1: Write `.github/workflows/ci-basic.yml` with the exact structure below**

```yaml
name: Basic Fast CI

on:
  pull_request:
    branches: [develop]
  push:
    branches: [develop]

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  secret-scan:
    name: Gitleaks Secret Scan
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          persist-credentials: false

      - name: Guard against committed .env files
        run: |
          if git ls-files '*.env' '**/.env' '.env.*' | grep -vE '(^|/)\.env\.example$' | grep -q .; then
            echo "ERROR: Tracked .env file detected outside .env.example:"
            git ls-files '*.env' '**/.env' '.env.*' | grep -vE '(^|/)\.env\.example$'
            exit 1
          fi

      - name: Prepare Gitleaks config (repo or inline fallback)
        run: |
          if [ -f .gitleaks.toml ]; then
            echo "GITLEAKS_CONFIG=.gitleaks.toml" >> "$GITHUB_ENV"
          else
            cat <<'EOF' > .gitleaks.basic.toml
          title = "Basic CI Gitleaks Fallback Config"
          [extend]
          useDefault = true
          [allowlist]
          description = "Known non-secret placeholders and example env file"
          paths = [
              '''^backend/\.env\.example$''',
              '''^\.github/workflows/ci-basic\.yml$''',
          ]
          regexes = [
              '''replace-with-a-random-secret-of-at-least-32-characters''',
              '''generate-a-strong-random-secret-key-at-least-32-chars''',
              '''qa-automation-test-secret-key-at-least-32-chars-long''',
              '''ci-ephemeral-test-secret-key-at-least-32-characters-long''',
              '''ci-basic-ephemeral-test-secret-key-at-least-32-chars''',
              '''timing-equalizer-dummy-secret-key''',
          ]
          EOF
            echo "GITLEAKS_CONFIG=.gitleaks.basic.toml" >> "$GITHUB_ENV"
          fi

      - name: Run Gitleaks
        uses: gitleaks/gitleaks-action@v2
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}

      - name: Cleanup temporary Gitleaks config
        if: always()
        run: rm -f .gitleaks.basic.toml

  unit-tests:
    name: Backend Unit Tests
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false

      - name: Detect backend test layout
        id: layout
        run: |
          if [ -f pyproject.toml ] && [ -d tests/unit ]; then
            echo "mode=unified" >> "$GITHUB_OUTPUT"
          elif [ -d backend/tests ]; then
            echo "mode=legacy" >> "$GITHUB_OUTPUT"
          else
            echo "mode=none" >> "$GITHUB_OUTPUT"
          fi

      - name: Set up Python 3.12
        if: steps.layout.outputs.mode != 'none'
        uses: actions/setup-python@v5
        with:
          python-version: "3.12"
          cache: pip
          cache-dependency-path: requirements*.txt

      - name: Install backend and unit test dependencies
        if: steps.layout.outputs.mode != 'none'
        run: |
          python -m pip install --upgrade pip
          if [ -f requirements.txt ]; then pip install -r requirements.txt; fi
          if [ -f requirements-dev.txt ]; then pip install -r requirements-dev.txt; fi
          python -c "import pytest" 2>/dev/null || pip install pytest==8.4.2
          pip install flake8==7.5.0

      - name: Compile, Flake8 critical syntax check, and FastAPI OpenAPI smoke check
        if: steps.layout.outputs.mode != 'none'
        env:
          SECRET_KEY: ci-basic-ephemeral-test-secret-key-at-least-32-chars
          DEBUG: "false"
          SMTP_ENABLED: "false"
        run: |
          if [ -d backend/app ]; then
            python -m compileall -q backend/app
            flake8 backend/app backend/tests --count --select=E9,F63,F7,F82 --show-source --statistics 2>/dev/null || \
              flake8 backend/app --count --select=E9,F63,F7,F82 --show-source --statistics
            PYTHONPATH=backend python -c "from app.main import app; paths = app.openapi()['paths']; assert len(paths) > 0"
          fi

      - name: Run Backend Unit Tests
        if: steps.layout.outputs.mode != 'none'
        env:
          SECRET_KEY: ci-basic-ephemeral-test-secret-key-at-least-32-chars
          DEBUG: "false"
          SMTP_ENABLED: "false"
        run: |
          if [ "${{ steps.layout.outputs.mode }}" = "unified" ]; then
            pytest -m "unit and not frontend_gap" -v
          else
            PYTHONPATH=backend pytest backend/tests -v
          fi

      - name: Pass cleanly when no backend tests exist yet
        if: steps.layout.outputs.mode == 'none'
        run: echo "No backend test suite present on this branch yet; passing cleanly."

  frontend-lint-build:
    name: Frontend Lint & Build
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false

      - name: Detect frontend workspace
        id: fe
        run: |
          if [ -f frontend/package.json ]; then
            if [ ! -f frontend/package-lock.json ]; then
              echo "ERROR: frontend/package.json exists without frontend/package-lock.json (npm ci requires lockfile)."
              exit 1
            fi
            echo "exists=true" >> "$GITHUB_OUTPUT"
          else
            echo "exists=false" >> "$GITHUB_OUTPUT"
          fi

      - name: Set up Node 22
        if: steps.fe.outputs.exists == 'true'
        uses: actions/setup-node@v4
        with:
          node-version: "22"
          cache: npm
          cache-dependency-path: frontend/package-lock.json

      - name: Install, Lint, and Build Frontend
        if: steps.fe.outputs.exists == 'true'
        run: |
          npm --prefix frontend ci
          npm --prefix frontend run lint
          npm --prefix frontend run build

      - name: Pass cleanly when branch has no frontend
        if: steps.fe.outputs.exists != 'true'
        run: echo "No frontend/package.json on this branch; skipping FE lint/build cleanly without Skipped status."
```

- [ ] **Step 2: Validate YAML syntax locally**

Run:
```bash
python -c "import yaml; data = yaml.safe_load(open('.github/workflows/ci-basic.yml', encoding='utf-8')); assert sorted(data['jobs'].keys()) == ['frontend-lint-build', 'secret-scan', 'unit-tests']"
```
Expected: Exits 0 without YAML parse errors.

---

### Task 2: Push `ci-basic.yml` to `origin/develop` & Verify Both Open PRs

- [ ] **Step 1: Commit and push `.github/workflows/ci-basic.yml` onto `develop`**
  - Create a single-file commit on `develop` (or PR `chore/ci-basic -> develop`) adding **only** `.github/workflows/ci-basic.yml`.
  - Confirm `on: push` triggers **Basic Fast CI** on `develop` and all 3 checks (`Gitleaks Secret Scan`, `Backend Unit Tests`, `Frontend Lint & Build`) report green.

- [ ] **Step 2: Trigger and verify PR 1 (`origin/fix/backend-security-hardening -> origin/develop`)**
  - Ensure zero merge conflict on `README.md` / `requirements.txt`, and if PR was already open, click **Update branch** (or push a trigger commit) so GitHub rebuilds `refs/pull/<id>/merge` with `ci-basic.yml`.
  - Expected:
    - `Gitleaks Secret Scan`: PASS (`.env.example` and dummy test keys allowlisted; tracked `.env` guard passes).
    - `Backend Unit Tests`: PASS (`mode=legacy`, runs `compileall`, `flake8 E9/F63/F7/F82`, FastAPI OpenAPI smoke, and `PYTHONPATH=backend pytest backend/tests -v`).
    - `Frontend Lint & Build`: PASS cleanly via fallback step (no `Skipped` state).

- [ ] **Step 3: Trigger and verify PR 2 (`origin/feat/redesign-ui-v3 -> origin/develop`)**
  - Resolve any conflict with `develop` if present and trigger merge ref.
  - Expected:
    - `Gitleaks Secret Scan`: PASS.
    - `Backend Unit Tests`: PASS.
    - `Frontend Lint & Build`: PASS (`npm --prefix frontend ci && npm --prefix frontend run lint && npm --prefix frontend run build`).

- [ ] **Step 4: Negative verification (per `github-actions-templates`)**
  - Test a temporary failing PR against `develop` (e.g. deliberate ESLint error or failing assertion in a test) and confirm the check fails red and blocks merge.

---

### Task 3: Configure Branch Protection on `develop`

- [ ] **Step 1: Configure GitHub Settings → Branches (or Rulesets) → `develop`**
  - Check **Require a pull request before merging**.
  - Check **Require status checks to pass before merging** + **Require branches to be up to date before merging**.
  - Add **only** these 3 checks from `ci-basic.yml`:
    - `Gitleaks Secret Scan`
    - `Backend Unit Tests`
    - `Frontend Lint & Build`
  - Keep heavy jobs from `security-qa-ci.yml` (`M4 QA & 18-Group Pentest Suite`, `Semgrep`, `dependency-audit`) **excluded** from `develop` Branch Protection so feature merges finish in ~2–5 minutes.

---

## Optional Future Extensions (Keep Out of `develop` Until Needed)

1. **Action SHA Pinning:** Replace `@v4`, `@v5`, `@v2` tags with immutable 40-char Git commit SHAs after initial verification on `develop` (`A03:2025`).
2. **Docker Compose Gate (post-M4-10):** Add a `docker` job guarded on `[ -f docker-compose.yml ]` only after `Dockerfile` + `docker-compose.yml` are merged, or keep Docker validation in a release/staging workflow to protect the 2–5 min `develop` merge SLA.
3. **Frontend Unit Tests (`npm --prefix frontend test`):** Once `vitest` is added to `frontend/package.json` (`FE-GAP-06`), add a single conditional check inside `frontend-lint-build` (`npm run test --if-present`).
