# `test_agylog.md` — Nhật ký Xây dựng Hạ tầng QA Automation & 18 Nhóm Pentest

- **Dự án:** `personal-finance-web` (`f:\VScode_workspace\github_project\personal-finance-web`)
- **Nhánh hiện tại:** `test/qa-automation` (tạo từ `test/fullstack`, commit `ca55a93` sau khi merge `origin/fix/backend-security-hardening`)
- **Cơ sở dữ liệu kiểm thử:** PostgreSQL `pfw_test` (tự động dựng sạch qua chuỗi migration Alembic `0001` → `0012_subcategory_user_owner`)
- **Các tài liệu liên quan:**
  - Kế hoạch kiểm thử M4-01: [`docs/test-plan.md`](file:///f:/VScode_workspace/github_project/personal-finance-web/docs/test-plan.md)
  - Báo cáo kết quả & sai sót thực tế: [`docs/test-report.md`](file:///f:/VScode_workspace/github_project/personal-finance-web/docs/test-report.md)
  - Thiết kế & Kế hoạch chi tiết: [`2026-11-29-qa-pentest-suite-design.md`](file:///f:/VScode_workspace/github_project/personal-finance-web/docs/superpowers/specs/2026-11-29-qa-pentest-suite-design.md), [`2026-11-29-qa-pentest-suite-plan.md`](file:///f:/VScode_workspace/github_project/personal-finance-web/docs/superpowers/plans/2026-11-29-qa-pentest-suite-plan.md)

---

## 1. Tóm tắt chuỗi Prompt & Quyết định kiến trúc

1. **Khởi tạo & Chẩn đoán môi trường:**
   - Gỡ lỗi chạy `uvicorn app.main:app --reload`, chạy thử `unittest` backend (`backend/tests/`), đồng bộ nhánh Git (`origin/feat/ui-redesign-v2`, `origin/fix/backend-security-hardening`) và kiểm tra tác động tương thích ngược giữa Backend security hardening với Frontend.
   - Đọc nội dung PR `fix/backend-security-hardening` (upload 10MB/magic bytes/path traversal, admin-only exchange-rate sync, ownership `transaction_subcategories.user_id`, token/session revocation, rate limiter + `Retry-After`) và xác nhận các khoảng trống phía Frontend chưa theo kịp.
2. **Định hướng Mảng 2 (QA Automation & Manual — `M4-01`, `M4-02`, `M4-07`, `M4-08`, `M4-09`):**
   - Đặt tên nhánh `test/qa-automation`, tích hợp GitHub Actions CI để tự động quét bảo mật & chạy kiểm thử qua từng cấp độ.
3. **Chốt yêu cầu tổng quát (`CHECKLIST_PENTEST.docx.md` — tối thiểu 18 nhóm Pentest):**
   - Áp dụng cấu trúc thư mục gốc `tests/` theo 4 tầng tháp kiểm thử (`unit/`, `integration/`, `system/`, `acceptance/`), gắn `pytest` markers nghiêm ngặt cho cả Backend & Frontend.
   - **Nguyên tắc bất di bất dịch:** Bộ test phải chặt chẽ và trung thực — khi Backend hoặc Frontend còn thiếu chức năng hoặc tồn tại lỗ hổng, test phải báo **FAILED** rõ ràng, không làm giả kết quả xanh.
4. **Chọn Phương án 1 & Lập báo cáo đối soát:**
   - Dựng toàn bộ cây thư mục `tests/` mới, khôi phục UTF-8 `docs/test-plan.md` & `docs/evidence/README.md` từ nhánh `docs/test-plan` (commit `d1d32d1`), chạy thực nghiệm trên PostgreSQL `pfw_test`, kiểm tra bảo mật SAST/dependency audit, thực hiện code review và ghi nhận đầy đủ các ca Đạt / Lỗi / Chưa test vào [`docs/test-report.md`](file:///f:/VScode_workspace/github_project/personal-finance-web/docs/test-report.md) cùng nhật ký này.

---

## 2. Cấu trúc hạ tầng Test & CI đã xây dựng

| Thành phần | Mục đích & Phạm vi | Đường dẫn |
|---|---|---|
| Cấu hình Pytest & Markers | Đặt `pythonpath = [".", "backend"]`, `--strict-markers --strict-config`, đăng ký đầy đủ markers `unit`/`integration`/`system`/`acceptance`, M4 (`authz`, `rollback`, `concurrency`, `e2e`, `uat`, `frontend_gap`), `pentest_01`..`pentest_18`, `owasp_a01`..`owasp_a10` | [`pyproject.toml`](file:///f:/VScode_workspace/github_project/personal-finance-web/pyproject.toml) |
| Công cụ QA/SAST Python | Ghim phiên bản `pytest==8.4.2`, `bandit==1.8.3`, `pip-audit==2.9.0` | [`requirements-dev.txt`](file:///f:/VScode_workspace/github_project/personal-finance-web/requirements-dev.txt) |
| Fixtures & Cô lập `pfw_test` | Ép `DATABASE_URL` sang `pfw_test` trước khi import ORM; tạo DB & chạy `alembic upgrade head`; dọn bảng theo đúng thứ tự FK; cung cấp `stateless_client`, `api_client` (có rollback guard), `three_role_actors`, reset `rate_limiter` | [`tests/conftest.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/conftest.py) |
| Shared Test Helpers | Tách `create_user_with_token`, `future_goal_deadline`, `frontend_source_files`, `api_create_account`, `api_create_transaction`, `api_create_goal` tránh trùng lặp & double-import `conftest` | [`tests/helpers.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/helpers.py) |
| Tầng 1 — Backend Unit Tests | Di chuyển toàn bộ 166 test gốc từ `backend/tests/` sang `tests/unit/backend/` (165 unit mock + `test_real_postgresql_concurrency_if_available` được gắn riêng marker `integration`/`requires_db`) | [`tests/unit/backend/conftest.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/unit/backend/conftest.py) |
| Tầng 1 — Frontend Security Contracts | 8 ca kiểm tra tĩnh tính tương thích bảo mật FE (`Retry-After` 429, độ mạnh mật khẩu, RBAC đồng bộ tỷ giá, khóa sửa/ẩn system subcategory, validate upload 10MB, cấm `localStorage`, cấm XSS DOM sinks, test runner) | [`test_frontend_security_contract.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/unit/frontend/test_frontend_security_contract.py) |
| Tầng 2 — Integration `M4-02` | Kiểm tra Alembic head động, `btree_gist`, 32 bảng & `Base.metadata.tables`, seed roles/currencies/categories, partial unique indexes migration `0012` | [`test_migrations_pfw_test.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/integration/test_migrations_pfw_test.py) |
| Tầng 2 — Integration `M4-07` | Ma trận phân quyền 3+1 vai trò (Anonymous 401, User A vs User B IDOR 403/404, Admin vs User & khóa sửa system categories cho cả User và Admin, xác minh mass-assignment `roles`/`status`) | [`test_authz_matrix_m4_07.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/integration/test_authz_matrix_m4_07.py) |
| Tầng 2 — Integration `M4-08` | Kiểm chứng rollback nguyên tử DB khi vượt số dư, trùng `dedup_hash`, chuyển khoản lỗi, nạp Goal thiếu tiền hoặc vượt target với ví đủ tiền, confirm import vượt số dư | [`test_rollback_m4_08.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/integration/test_rollback_m4_08.py) |
| Tầng 2 — Integration `M4-09` | 3 bài kiểm thử đa luồng `threading.Barrier(timeout=10)` trên PostgreSQL `pfw_test` thật: rút tiền song song, góp mục tiêu song song, chuyển khoản 2 chiều chống deadlock | [`test_concurrency_m4_09.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/integration/test_concurrency_m4_09.py) |
| Tầng 3 — System Backend E2E | Luồng đầy đủ Register → Accounts → Tags/Categories → Tx/Attachment → Transfer → Budget/Alerts → Goal → CSV Import → Logout; và luồng Forgot/Reset Password thu hồi session | [`test_e2e_backend_flows.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/system/test_e2e_backend_flows.py) |
| Tầng 3 — System Frontend & Build | Đối chiếu đường dẫn `frontend/src/features/*/api.js` với FastAPI OpenAPI `/api/v1`, chạy thật `npm run lint` & `npm run build`, kiểm tra thiếu Playwright/Cypress | [`test_e2e_frontend_flows.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/system/test_e2e_frontend_flows.py) |
| Tầng 4 — Acceptance 18 Pentest | 19 bài test bao phủ đủ 18 nhóm `pentest_01`..`pentest_18` từ `CHECKLIST_PENTEST.docx.md` (bao gồm kiểm tra `alg=none` JWT, XXE/XML bomb, CSV formula injection, 429 rate limit, 10MB limit, audit logs) | [`test_pentest_18_checklist.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/acceptance/test_pentest_18_checklist.py) |
| Tầng 4 — Acceptance UAT | Quy đổi đa tiền tệ (`balance_base=None` khi thiếu tỷ giá) và cảnh báo ngân sách tái nạp sau khi xóa rồi tạo lại giao dịch chi | [`test_uat_business_rules.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/tests/acceptance/test_uat_business_rules.py) |
| CI & Gitleaks | Pipeline 4 jobs (`secret-scan`, `dependency-audit`, `sast-scan` với Bandit & Semgrep `1.187.0`, `qa-test-suite` trên PostgreSQL 16 tách rõ cổng chặn và báo cáo `frontend_gap`) | [`security-qa-ci.yml`](file:///f:/VScode_workspace/github_project/personal-finance-web/.github/workflows/security-qa-ci.yml), [`.gitleaks.toml`](file:///f:/VScode_workspace/github_project/personal-finance-web/.gitleaks.toml) |

---

## 3. Các vấn đề kỹ thuật & Code Review đã xử lý trong quá trình dựng suite

1. **Rào cản dữ liệu seed & trigger DB khi cleanup (`pfw_test`):**
   - `Pydantic EmailStr` từ chối TLD `.local` (`user_a@pfw.local`) → chuẩn hóa toàn bộ email fixture sang `@example.com`.
   - `TRUNCATE ... CASCADE` xóa sạch bảng seed từ Alembic → chuyển sang `DELETE` có chọn lọc theo thứ tự FK ngược để giữ `roles`, `currencies`, `alembic_version`, và các `transaction_categories`/`transaction_subcategories` có `user_id IS NULL`.
   - Trigger PostgreSQL `trg_tx_lock_linked` chặn xóa giao dịch nguồn `'goal'`/`'loan'` → xóa bảng con và cập nhật `source = 'manual'` trước khi dọn `transactions`.
2. **Sửa lỗi khớp hàm Backend phát hiện khi chạy thật:**
   - Đồng bộ tên method mock email từ `send_reset_password_email` sang `send_password_reset_email`, HTTP status reuse reset token là `401 Unauthorized`, tên key phản hồi `/accounts` là `total_assets_base`/`net_worth_base`, tên key `TestClient(..., client=("127.0.0.1", 50000))` cho middleware `trusted_proxies`.
3. **Khắc phục toàn bộ góp ý từ `code-reviewer` (`Critical` / `Important` / `Minor`):**
   - **CI Workflow:** Sửa lỗi `pytest tests/unit` dừng sớm vì `frontend_gap` khiến `integration`/`system`/`acceptance` không chạy trong CI — tách `-m "unit and not frontend_gap"` làm cổng chặn DB-free và chạy báo cáo `-m "frontend_gap"` với `continue-on-error: true`; thêm `if: ${{ !cancelled() && steps.deps.outcome == 'success' }}`; ghim `semgrep==1.187.0`; bỏ chạy trùng `npm run lint`/`build` ở `sast-scan`; bổ sung `-U postgres -d pfw_test` cho `pg_isready`.
   - **Gitleaks Allowlist:** Gỡ bỏ việc miễn trừ cả thư mục `tests/.*` và `docs/.*`, chỉ giữ regex placeholder cụ thể và tệp template/CI.
   - **Test Isolation & Helpers:** Xóa bảng user-owned categories/subcategories trước `users` theo đúng thứ tự topo FK; thêm `rollback` trong `_override_get_db`; gọi `get_settings.cache_clear()` trước khi import `app.core.database`; bổ sung `stateless_client` cho các test không cần DB (`pentest_01`, `pentest_14`); tách `tests/unit/backend/conftest.py` dùng `Path.is_relative_to` và xếp `test_real_postgresql_concurrency_if_available` vào `integration` thay vì `unit`.
   - **Tăng độ chặt test:** Thêm `Barrier(timeout=10)` + `barrier.abort()` + `assert not t.is_alive()` ở `M4-09`; bổ sung bước tạo lại khoản chi trong test budget rearm; tách ví đủ tiền `200,000.00` để test đúng nhánh over-target tại `M4-08`; kiểm tra cả `admin` nhận `403` khi PATCH system category/subcategory và `GET /users/me` tại `M4-07`; kiểm tra thực tế từ chối JWT `alg=none` ở `pentest_11`.

---

## 4. Kết quả kiểm chứng sau chỉnh sửa cuối cùng

| Lệnh kiểm chứng | Kết quả quan sát trực tiếp |
|---|---|
| `.\.venv\Scripts\pytest.exe -v` | **`9 failed, 205 passed, 9 warnings in 58.02s`** (214 items; `backend/app/` và `frontend/` giữ nguyên không bị sửa) |
| └─ Phân theo thư mục (`214` test) | `unit/backend`: 166/166 PASS; `unit/frontend`: 2 PASS / 6 FAIL (`FE-GAP-01..06`); `integration`: 13/13 PASS; `system`: 5 PASS / 1 FAIL (`FE-GAP-07`); `acceptance`: 19 PASS / 2 FAIL (`PENTEST-01`, `PENTEST-05`) |
| `.\.venv\Scripts\pytest.exe -m "unit and not frontend_gap" -q` | **`167 passed, 47 deselected, 3 warnings in 6.06s`** (exit 0, không đụng DB) |
| `.\.venv\Scripts\pytest.exe -m "frontend_gap" -q` | **`7 failed, 207 deselected, 2 warnings in 1.13s`** (`FE-GAP-01..07`) |
| `.\.venv\Scripts\bandit.exe -r backend/app -ll -ii` | 0 High, **1 Medium** (`B314:blacklist` tại `backend/app/services/exchange_rate_service.py:31`), 8 Low bị lọc bởi `-ll` |
| `.\.venv\Scripts\pip-audit.exe -r requirements.txt` | **`No known vulnerabilities found`** (exit 0) |
| `npm --prefix frontend audit --audit-level=high` | Exit 0 (0 High/Critical; 3 Moderate trong dev dependency `minimatch` → `@eslint/config-array` → `eslint`) |
| `npm --prefix frontend run lint` | Exit 0 (`0 errors, 1 warning` ở `frontend/public/mockServiceWorker.js`) |
| `npm --prefix frontend run build` | Exit 0 (`vite v8.3.4`, 183 modules, built in `634ms`) |

---

## 5. Khuyến nghị bước tiếp theo cho team Backend & Frontend

1. **Backend (`fix/backend-security-hardening` hoặc PR tiếp theo):**
   - Tắt `/docs`, `/redoc`, `/openapi.json` khi `settings.debug is False` trong [`backend/app/main.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/backend/app/main.py) (xử lý `PENTEST-01`).
   - Escape/từ chối tiền tố công thức (`=`, `+`, `-`, `@`, `\t`, `\r`) khi parse/lưu/export CSV trong [`import_service.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/backend/app/services/import_service.py) (xử lý `PENTEST-05`).
   - Dùng `defusedxml.ElementTree.fromstring` tại [`exchange_rate_service.py`](file:///f:/VScode_workspace/github_project/personal-finance-web/backend/app/services/exchange_rate_service.py#L31) (xử lý Bandit `B314`).
2. **Frontend (`feat/ui-redesign-v2` hoặc nhánh tích hợp):**
   - Xử lý `FE-GAP-01..05` (đọc `Retry-After` khi `429`, siết regex & byte limit trong `passwordError()`, kiểm tra role `admin` cho nút Sync tỷ giá, kiểm tra `subcategory.user_id !== null`, loại bỏ `localStorage` cho JWT/refresh token hoặc chuyển sang `httpOnly` cookie / in-memory).
   - Cài đặt `vitest` + Testing Library và `@playwright/test` để bật `FE-GAP-06`, `FE-GAP-07` và chạy nhóm `TC-FE-A-*`, `TC-FE-M-*`.
3. **Thủ công & Hạ tầng (`M4` / `M2`):**
   - Bổ sung minh chứng video 2 cửa sổ `psql` (`M4-09`), các bài kiểm thử 3 VM / Backup-Restore / EXPLAIN trong `docs/evidence/` và cập nhật trạng thái chi tiết từng dòng `TC-*` trong [`docs/test-plan.md`](file:///f:/VScode_workspace/github_project/personal-finance-web/docs/test-plan.md).
