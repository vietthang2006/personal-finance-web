# Checklist Bảo mật Vận hành, Production CI/CD & Ma trận Tuân thủ 18 Nhóm Pentest

- **Cập nhật gần nhất:** 2026-12-09 (`feat/deploy`)
- **Phiên diễn tập `sim-3vm` trước đó:** 2026-12-07 (`14:52Z–15:00Z`, Bùi Tiến Thành / `ops-verifier`, commit gốc `c93ed63`)
- **Môi trường kiểm chứng:** Windows + Docker Desktop (Docker Engine `29.2.1`), PostgreSQL `17` (`pfw_test`), MinIO `pgsty/minio:RELEASE.2026-08-04T00-00-00Z`, GitHub Actions (`ubuntu-latest`, Python `3.12`, Node `22`, PostgreSQL `17`)
- **Tiêu chuẩn đối chiếu:** `CHECKLIST_PENTEST.docx.md` (18 nhóm kiểm thử + 33 lỗ hổng tối thiểu + OWASP Top 10:2025 A01–A10), OWASP Top 10 CI/CD Security Risks (`CICD-SEC-1..10`), Mozilla SSL Configuration Intermediate (TLS 1.2/1.3)
- **Issue / PR liên quan:** `M4-10`, `M4-12`

> **Nguyên tắc trung thực (`rule.md` §V.1):** Toàn bộ kết quả bên dưới phản ánh đúng dữ liệu đo đạc thực tế. Các lỗi ứng dụng có sẵn (như BFLA trên `POST /api/v1/exchange-rates/sync` và `FE-GAP-01..06`) **không bị bỏ qua (`skip`/`xfail`) hay nới lỏng assertion** mà được ghi nhận rõ ràng để xử lý triệt để trước khi mở cổng release production.

---

## Phần 1 — Kiến trúc Production CI/CD & Hardening (OWASP CI/CD Top 10)

### 1.1. Phân tách 2 tầng Workflow CI

| Workflow | Vai trò | Triggers | Các cổng kiểm tra |
|---|---|---|---|
| [`.github/workflows/ci-basic.yml`](../../.github/workflows/ci-basic.yml) | **Fast PR Gate** (phản hồi nhanh 3–5 phút) | `pull_request` (`main`, `master`, `develop`, `staging`, `feat/**`, `test/**`), `push`, `workflow_dispatch` | 1) Tracked `.env`/`*.key`/`*.pem`/`*.dump` guard + Gitleaks `v3.0.0`<br>2) `docker compose --env-file ... config --quiet` cho cả 4 stack<br>3) `compileall` + `flake8` (E9/F63/F7/F82) + FastAPI OpenAPI smoke + Unit DB-free + upload JUnit artifact<br>4) Frontend `npm ci`, `lint`, `build` |
| [`.github/workflows/security-qa-ci.yml`](../../.github/workflows/security-qa-ci.yml) | **Comprehensive Production Security & 4-Tier QA Gate** | `pull_request`, `push` (gồm `main`, `develop`, `feat/**`, `tags: ["v*"]`), `schedule` (`0 3 * * 1` weekly CVE scan), `workflow_dispatch` | 1) `secret-scan`: Tracked file guard + Gitleaks `v3.0.0`<br>2) `dependency-audit`: `pip-audit` JSON + `npm audit --audit-level=high` JSON<br>3) `sast-scan`: Bandit (`-ll -ii` JSON) + Semgrep `1.187.0` (`p/python`, `p/react`, `p/owasp-top-ten` SARIF `--error`)<br>4) `container-iac-scan`: 4x Compose validation + Trivy `v0.36.0` IaC (`config`) & built image (`backend/Dockerfile`, `frontend/Dockerfile`) scan (SARIF + CRITICAL gate)<br>5) `qa-test-suite`: PostgreSQL `17`, 4 tầng `unit` / `integration` / `system` / `acceptance` (18-group pentest) + tracker `frontend_gap` + upload `tests/result/`<br>6) `dast-runtime-probe`: Khởi chạy Uvicorn thực (`DEBUG=false`) kiểm tra HTTP security headers, `/docs`+`/redoc`+`/openapi.json` `404`, `no-store`, CORS, `TRACE` `405`, `/api/v1/admin/overview` `401`, lỗi JSON không lộ traceback, và cấu hình `frontend/nginx-tls.conf.template`<br>7) `ci-gate-summary`: Tổng hợp `$GITHUB_STEP_SUMMARY` và chặn merge nếu bất kỳ cổng bắt buộc nào không `success` |

### 1.2. Hardening Chuỗi Cung ứng CI/CD (`CICD-SEC-1..10`)

- **Least-Privilege Permissions:** Cả hai workflow đặt mức tối thiểu `permissions: contents: read`; không sử dụng `write-all` hay `pull_request_target`; mọi bước `actions/checkout` đều đặt `persist-credentials: false`.
- **Action Version Pinning & Chính sách SHA + Dependabot:**
  - Đã thay toàn bộ floating major tags (`@v4`, `@v5`, `@v2`) bằng commit SHA đã xác minh (`actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2`) và exact release tags đã xác minh (`actions/setup-python@v5.6.0`, `actions/setup-node@v4.4.0`, `actions/upload-artifact@v4.6.2`, `gitleaks/gitleaks-action@v3.0.0` chạy Node 24, `aquasecurity/trivy-action@v0.36.0`).
  - Khuyến nghị vận hành trên repo production: bật Dependabot (`package-ecosystem: "github-actions"`) và dùng `pinact` / `ratchet` để đồng bộ full-length commit SHA định kỳ cho các third-party actions còn lại, kết hợp GitHub Branch Protection bắt buộc check `Security & QA Gate Summary` trên `main`.
- **Runtime & Database Parity:** Đồng bộ toàn hệ thống CI/CD và Docker sang **Python `3.12`**, **Node `22`**, và **PostgreSQL `17`** (loại bỏ lệch phiên bản `3.13` / `postgres:16` trước đây).
- **Concurrency Safety:** Hủy run cũ trên nhánh PR/feature để tiết kiệm runner, nhưng **không hủy** run đang chạy trên `refs/heads/main` và release tags `v*`.
- **Artifact Retention:** Xuất và lưu trữ dài hạn (`14–30 ngày`) toàn bộ bằng chứng kiểm toán: JUnit XML theo từng tầng (`junit-unit.xml`, `junit-integration.xml`, `junit-system.xml`, `junit-acceptance.xml`), `test-report-latest.md`, `pip-audit.json`, `npm-audit.json`, `bandit.json`, `semgrep.sarif`, `trivy-{iac,backend,frontend}.sarif`, và `dast-probe.json` (tương thích 100% cả GitHub Free/Private không có GHAS).

---

## Phần 2 — Ma trận Tuân thủ 18 Nhóm Pentest (`CHECKLIST_PENTEST.docx.md` §1)

| STT | Nhóm kiểm thử | Pytest Marker & Ca kiểm thử tự động | Cổng CI / Công cụ bổ trợ | Trạng thái đo (2026-12-09) |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Information Gathering** | `pentest_01`: `test_pentest_01_health_minimal_and_docs_disabled_when_debug_false` (`/health` tối giản, `/docs`, `/redoc`, `/openapi.json` == `404`, ẩn `x-powered-by`) | `dast-runtime-probe` (HTTP live probe), Nginx `server_tokens off` | **Đạt** |
| 2 | **Authentication** | `pentest_02`: `test_pentest_02_weak_passwords_enumeration_and_bruteforce_lockout`, `test_pentest_02_password_reset_rejects_invalid_tokens_and_hides_raw_token`, `test_auth_security_hardening.py` (13 ca), `test_password_reset_service.py` | `qa-test-suite` (`unit`, `integration`, `acceptance`) | **Đạt** *(lưu ý `FE-GAP-02` validate client)* |
| 3 | **Authorization** | `pentest_03`: `test_pentest_03_admin_vs_user_and_cross_user_isolation`, `test_pentest_03_bfla_admin_endpoints_and_mass_assignment_blocked`, `test_authz_matrix_m4_07.py` | `qa-test-suite`, `dast-runtime-probe` (`/api/v1/admin/overview` == `401`) | **Cảnh báo (1 lỗi ứng dụng)** — xem §5 (`POST /api/v1/exchange-rates/sync`) |
| 4 | **Session Management** | `pentest_04`: `test_pentest_04_jwt_tampering_and_refresh_reuse_detection`, `test_pentest_04_logout_revocation_and_token_type_confusion`, `test_auth_security_hardening.py` | `qa-test-suite` (sid binding, refresh rotation/reuse revocation, immediate logout revocation) | **Đạt** |
| 5 | **Injection** | `pentest_05`: `test_pentest_05_sql_injection_payloads_safely_handled`, `test_pentest_05_csv_import_neutralizes_spreadsheet_formula_injection`, `test_pentest_08_no_command_injection_ssti_or_unsafe_deserialization_sinks` | `sast-scan` (Bandit + Semgrep `p/python`, `p/owasp-top-ten`) | **Đạt** |
| 6 | **Cross-Site Scripting** | `pentest_06`: `test_pentest_06_xss_response_headers_and_json_content_type`, `test_pentest_06_reflected_xss_error_response_is_json_with_nosniff`, `test_frontend_avoids_unsafe_dom_sinks` | `sast-scan` (Semgrep `p/react`), Nginx CSP | **Đạt (Backend)** *(lưu ý lỗi sẵn có `test_frontend_avoids_unsafe_dom_sinks`)* |
| 7 | **File Handling** | `pentest_07`: `test_pentest_07_rejects_svg_html_spoofed_magic_bytes_and_traversal`, `test_pentest_07_cross_user_attachment_download_blocked_and_safe_headers`, `test_attachment_minio.py` (8 ca), `test_attachment_service.py` (6 ca) | `qa-test-suite` (`unit` + `acceptance`) | **Đạt (Backend)** *(lưu ý lỗi sẵn có FE upload contract)* |
| 8 | **Server-Side Vulnerabilities** | `pentest_08`: `test_pentest_08_xxe_and_xml_bomb_blocked_on_vcb_parser` (defusedxml + fixed HTTPS origin chống SSRF), `test_pentest_08_no_command_injection_ssti_or_unsafe_deserialization_sinks` (AST audit) | `sast-scan` (Bandit + Semgrep) | **Đạt** |
| 9 | **Security Misconfiguration** | `pentest_09`: `test_pentest_09_security_headers_cors_and_cache_control`, `test_pentest_09_trace_method_rejected_and_auth_providers_no_store`, `test_cors_config.py` | `dast-runtime-probe`, `container-iac-scan` (Trivy IaC + 4x Compose validation) | **Đạt** |
| 10 | **Sensitive Data Exposure** | `pentest_10`: `test_pentest_10_api_never_leaks_hashes_or_secrets_and_env_is_ignored`, `test_pentest_02_password_reset_rejects_invalid_tokens_and_hides_raw_token` | `secret-scan` (Gitleaks `v3.0.0` + tracked `.env`/`*.key`/`*.pem`/`*.dump` guard) | **Đạt** |
| 11 | **Cryptography** | `pentest_11`: `test_pentest_11_bcrypt_sha256_and_jwt_strength_enforced`, `test_pentest_11_nginx_tls_hardening_policy` (`TLSv1.2 TLSv1.3`, HSTS, no tickets, modern ciphers) | `dast-runtime-probe` (kiểm tra `nginx-tls.conf.template`), VM1 HTTPS (`docs/deploy.md`) | **Đạt** |
| 12 | **Business Logic** | `pentest_12`: `test_pentest_12_negative_amounts_future_date_idempotency_and_locked_goal_tx`, `test_concurrency_m4_09.py`, `test_rollback_m4_08.py`, `test_uat_business_rules.py` | `qa-test-suite` (`integration` + `acceptance`) | **Đạt** |
| 13 | **API Security** | `pentest_13`: `test_pentest_13_rate_limit_429_and_pagination_caps`, `test_pentest_03_bfla_admin_endpoints_and_mass_assignment_blocked`, `test_authz_matrix_m4_07.py` | `qa-test-suite`, `dast-runtime-probe` | **Đạt (Rate Limit / Mass Assignment / Admin BFLA)** *(riêng `exchange-rates/sync` xem §5)* |
| 14 | **Client-side Security** | `pentest_14`: `test_pentest_14_clickjacking_header_and_no_open_redirect_patterns`, `test_frontend_does_not_store_auth_tokens_in_local_storage` (`frontend_gap`) | `dast-runtime-probe` (`X-Frame-Options: DENY`), Nginx `frame-ancestors 'none'` | **Đạt (Clickjacking/Redirect)** *(ghi nhận `FE-GAP-05` `localStorage` JWT)* |
| 15 | **Vulnerable Components** | `pentest_15`: `test_pentest_15_dependency_pinning_and_lockfile_present` | `dependency-audit` (`pip-audit` + `npm audit --audit-level=high`), `container-iac-scan` (Trivy image scan), lịch `schedule` hàng tuần | **Đạt** |
| 16 | **Error Handling** | `pentest_16`: `test_pentest_16_errors_never_leak_stack_traces_or_sql`, `test_pentest_16_malformed_json_and_auth_header_fail_closed` | `dast-runtime-probe` (malformed JSON `422` không lộ traceback) | **Đạt** |
| 17 | **Logging & Monitoring** | `pentest_17`: `test_pentest_17_security_events_logged_without_sensitive_secrets` (ghi `audit_logs`, không lộ password/access/refresh token) | `qa-test-suite` (`acceptance`) | **Đạt** |
| 18 | **Resource Consumption** | `pentest_18`: `test_pentest_18_upload_import_size_limits_and_rate_limiter_memory_cap` (>10MB -> `413`, LRU cap), Nginx `client_max_body_size 11m` | `qa-test-suite` (`unit` + `acceptance`) | **Đạt** |

---

## Phần 3 — Truy vết 33 Lỗ hổng Tối thiểu (`CHECKLIST_PENTEST.docx.md` §2)

| Nhóm | Lỗ hổng tối thiểu | Cơ chế kiểm chứng (Test / CI / Kiến trúc) | Trạng thái |
| :--- | :--- | :--- | :--- |
| **Xác thực & Phân quyền** | 1. Authentication Bypass | `test_pentest_04_*`, `test_pentest_16_malformed_json_and_auth_header_fail_closed`, `test_authz_matrix_m4_07.py` | Đạt |
| | 2. Brute Force / Rate Limiting | `test_pentest_02_*` (lockout 5 lần), `test_pentest_13_*` (429 + `Retry-After`) | Đạt *(FE: `FE-GAP-01`)* |
| | 3. Weak Password Policy | `test_pentest_02_*` (độ phức tạp + chặn identity-derived + <=72 bytes) | Đạt *(FE: `FE-GAP-02`)* |
| | 4. Password Reset Vulnerability | `test_pentest_02_password_reset_rejects_invalid_tokens_and_hides_raw_token`, `test_password_reset_service.py` | Đạt |
| | 5. IDOR / BOLA | `test_pentest_03_*`, `test_pentest_07_cross_user_attachment_download_blocked_and_safe_headers`, `test_authz_matrix_m4_07.py` | Đạt |
| | 6. Privilege Escalation | `test_pentest_03_bfla_admin_endpoints_and_mass_assignment_blocked` | Đạt (`/admin/*`) / **Lỗi** (`exchange-rates/sync`) |
| | 7. Session Management Vulnerability | `test_pentest_04_jwt_tampering_and_refresh_reuse_detection`, `test_pentest_04_logout_revocation_and_token_type_confusion` | Đạt |
| | 8. JWT Vulnerability | `test_pentest_11_*` (`alg=none` bị chặn, secret >=32 ký tự), `test_pentest_04_*` (type confusion + tampering) | Đạt |
| **Kiểm soát dữ liệu đầu vào** | 9. SQL Injection | `test_pentest_05_sql_injection_payloads_safely_handled` + SQLAlchemy ORM/parameterized queries + Bandit/Semgrep | Đạt |
| | 10. NoSQL Injection | **N/A (Kiến trúc)** — Hệ thống chỉ dùng PostgreSQL 17 quan hệ, không sử dụng MongoDB/NoSQL DB | N/A (Đã xác nhận) |
| | 11. Cross-Site Scripting (XSS) | `test_pentest_06_*`, Nginx CSP, Semgrep `p/react` | Đạt (Backend) / Lỗi sẵn có FE DOM sink |
| | 12. OS Command Injection | `test_pentest_08_no_command_injection_ssti_or_unsafe_deserialization_sinks` + Bandit + Semgrep | Đạt |
| | 13. Server-Side Template Injection (SSTI) | `test_pentest_08_no_command_injection_ssti_or_unsafe_deserialization_sinks` (không dùng Jinja2/template server-side) | Đạt |
| | 14. Cross-Site Request Forgery (CSRF) | API dùng `Authorization: Bearer` (không cookie session), strict CORS allowlist (`test_pentest_09_*`), không wildcard `*` | Đạt |
| | 15. Server-Side Request Forgery (SSRF) | `test_pentest_08_xxe_and_xml_bomb_blocked_on_vcb_parser` (hardcoded `https://portal.vietcombank.com.vn/...`, không nhận URL người dùng) | Đạt |
| | 16. XML External Entity (XXE) | `test_pentest_08_xxe_and_xml_bomb_blocked_on_vcb_parser` (`defusedxml` chặn `DOCTYPE`/`ENTITY` & XML >1MB) | Đạt |
| | 17. Insecure Deserialization | `test_pentest_08_no_command_injection_ssti_or_unsafe_deserialization_sinks` (0 `pickle`/`marshal`/`yaml.load`) + Bandit | Đạt |
| | 18. Path Traversal / LFI / RFI | `test_pentest_07_rejects_svg_html_spoofed_magic_bytes_and_traversal`, `test_attachment_minio.py`, `test_attachment_service.py` | Đạt |
| | 19. Unrestricted File Upload | `test_pentest_07_*` (chặn SVG/HTML/spoofed magic bytes), `test_pentest_18_*` (>10MB -> `413`) | Đạt (Backend) / Lỗi sẵn có FE contract |
| **Cấu hình & Bảo vệ dữ liệu** | 20. Sensitive Information Disclosure | `test_pentest_01_*`, `test_pentest_10_*`, `dast-runtime-probe` | Đạt |
| | 21. Security Misconfiguration | `test_pentest_09_*`, `container-iac-scan` (Trivy IaC + Compose validation), `dast-runtime-probe` | Đạt |
| | 22. SSL/TLS Weakness | `test_pentest_11_nginx_tls_hardening_policy`, `dast-runtime-probe`, `frontend/nginx-tls.conf.template` (TLS 1.2/1.3, Mozilla Intermediate) | Đạt |
| | 23. Missing Security Headers | `test_pentest_09_*`, `dast-runtime-probe` (`nosniff`, `DENY`, `no-referrer`, `Permissions-Policy`, `no-store`, HSTS/CSP tại Nginx) | Đạt |
| | 24. CORS Misconfiguration | `test_pentest_09_*`, `test_cors_config.py`, `dast-runtime-probe` | Đạt |
| | 25. Clickjacking | `test_pentest_14_*` (`X-Frame-Options: DENY`), Nginx `frame-ancestors 'none'` | Đạt |
| | 26. Open Redirect | `test_pentest_14_clickjacking_header_and_no_open_redirect_patterns` | Đạt |
| | 27. Vulnerable Components | `test_pentest_15_*`, `dependency-audit` (`pip-audit`, `npm audit`), `container-iac-scan` (Trivy image scan) | Đạt |
| | 28. Exposed Credentials / Secrets | `test_pentest_10_*`, `secret-scan` (Gitleaks `v3.0.0` + tracked `.env`/`*.key`/`*.pem`/`*.dump` guard), `certs/.gitignore` | Đạt |
| **Nghiệp vụ & API** | 29. Business Logic Vulnerability | `test_pentest_12_*`, `test_uat_business_rules.py`, `test_rollback_m4_08.py` | Đạt |
| | 30. Race Condition | `test_concurrency_m4_09.py` (5 luồng `threading.Barrier` trên PostgreSQL), `test_goal_concurrency.py` | Đạt |
| | 31. Mass Assignment | `test_pentest_03_bfla_admin_endpoints_and_mass_assignment_blocked` (register & PATCH `/users/me`) | Đạt |
| | 32. Broken Function Level Authorization | `test_pentest_03_bfla_admin_endpoints_and_mass_assignment_blocked` (Đạt), `test_pentest_03_admin_vs_user_and_cross_user_isolation` (**Lỗi `exchange-rates/sync`**) | **Cảnh báo (1 lỗi ứng dụng)** |
| | 33. Unrestricted Resource Consumption | `test_pentest_18_*` (>10MB -> `413`, LRU cap), `test_pentest_13_*` (pagination `limit<=100`), Nginx `11m` | Đạt |
| | *(Bổ sung từ bảng §2)* Improper Error Handling | `test_pentest_16_errors_never_leak_stack_traces_or_sql`, `test_pentest_16_malformed_json_and_auth_header_fail_closed` | Đạt |
| | *(Bổ sung từ bảng §2)* Insufficient Logging & Monitoring | `test_pentest_17_security_events_logged_without_sensitive_secrets` | Đạt |

---

## Phần 4 — Ma trận OWASP Top 10:2025 (`CHECKLIST_PENTEST.docx.md` §3)

| Mã | Nhóm rủi ro OWASP Top 10:2025 | Pytest Marker | Kiểm soát tự động (Tests & CI) | Trạng thái |
| :-: | :--- | :--- | :--- | :--- |
| **A01:2025** | Broken Access Control | `owasp_a01` | `pentest_03`, `pentest_07`, `pentest_13`, `test_authz_matrix_m4_07.py`, `dast-runtime-probe` | **Cảnh báo** (1 lỗi BFLA `exchange-rates/sync`) |
| **A02:2025** | Security Misconfiguration | `owasp_a02` | `pentest_01`, `pentest_09`, `pentest_14`, Trivy IaC (`container-iac-scan`), `dast-runtime-probe` | **Đạt** |
| **A03:2025** | Software Supply Chain Failures | `owasp_a03` | `pentest_15`, `pip-audit`, `npm audit`, Trivy image scan, pinned Actions, weekly `schedule` | **Đạt** |
| **A04:2025** | Cryptographic Failures | `owasp_a04` | `pentest_10`, `pentest_11` (bcrypt, SHA-256 refresh hash, JWT strength, Nginx TLS 1.2/1.3 + HSTS) | **Đạt** |
| **A05:2025** | Injection | `owasp_a05` | `pentest_05`, `pentest_06`, `pentest_08` (SQLi, CSV formula, XSS, XXE, AST command/SSTI), Bandit & Semgrep | **Đạt (Backend)** |
| **A06:2025** | Insecure Design | `owasp_a06` | `pentest_12`, `pentest_18`, `test_concurrency_m4_09.py`, `test_rollback_m4_08.py` | **Đạt** |
| **A07:2025** | Authentication Failures | `owasp_a07` | `pentest_02`, `pentest_04`, `test_auth_security_hardening.py` | **Đạt** *(FE: `FE-GAP-01/02/05`)* |
| **A08:2025** | Software or Data Integrity Failures | `owasp_a08` | `test_pentest_03_bfla_admin_endpoints_and_mass_assignment_blocked`, `test_pentest_08_no_command_injection_ssti_or_unsafe_deserialization_sinks`, pinned requirements/lockfile | **Đạt** |
| **A09:2025** | Security Logging and Alerting Failures | `owasp_a09` | `pentest_17` (`audit_logs` đầy đủ sự kiện bảo mật, không lộ password/token) | **Đạt** |
| **A10:2025** | Mishandling of Exceptional Conditions | `owasp_a10` | `pentest_16` (fail-closed `401`/`422`/`500`, không lộ stack trace/SQL/path) | **Đạt** |

---

## Phần 5 — Kết quả Kiểm chứng Thực tế (2026-12-09) & Ghi nhận Lỗi Mở

### 5.1. Lệnh đã chạy và kết quả đo trực tiếp (2026-12-09)

1. **Validate YAML toàn bộ workflow (`.github/workflows/*.yml`):**
   - Lệnh: `.venv\Scripts\python.exe -c "import yaml, pathlib; [yaml.safe_load(p.read_text(encoding='utf-8')) for p in sorted(pathlib.Path('.github/workflows').glob('*.yml'))]; print('ALL WORKFLOW YAMLS VALID')"`
   - Kết quả: **`ALL WORKFLOW YAMLS VALID`** (exit `0`).
2. **Bandit SAST (`backend/app`):**
   - Lệnh: `.venv\Scripts\python.exe -m bandit -r backend/app -ll -ii`
   - Kết quả: **`No issues identified`** (`0` High, `0` Medium trên `9,984` dòng code, exit `0`).
3. **SCA Dependency Audit (`pip-audit` trên `requirements.txt`):**
   - Lệnh: `.venv\Scripts\python.exe -m pip_audit -r requirements.txt`
   - Kết quả: **`No known vulnerabilities found`** (exit `0`).
4. **Bộ kiểm thử chấp nhận 18 nhóm Pentest (`tests/acceptance/test_pentest_18_checklist.py` trên PostgreSQL `pfw_test`):**
   - Lệnh: `.venv\Scripts\python.exe -m pytest tests/acceptance/test_pentest_18_checklist.py -v`
   - Kết quả: **`27 passed, 1 failed in 31.41s`** (trong đó 9/9 ca mới/bổ sung đều **PASSED**; 1 ca thất bại là lỗi ứng dụng BFLA sẵn có được báo cáo trung thực bên dưới).

### 5.2. Danh sách Lỗi Ứng dụng & Khoảng trống Frontend đang mở (KHÔNG che giấu)

| Mã / Vị trí | Mức độ | Mô tả lỗi thực tế ghi nhận | Khuyến nghị khắc phục |
| :--- | :---: | :--- | :--- |
| **`PENTEST-03 / BFLA`** (`backend/app/api/v1/exchange_rates.py`) | **High (A01:2025)** | `POST /api/v1/exchange-rates/sync` trả về `200 OK` cho người dùng thường (`role="user"`) thay vì `403 Forbidden`. Làm thất bại cả `test_pentest_03_admin_vs_user_and_cross_user_isolation` và `tests/unit/backend/accounts/test_exchange_rate_api.py::test_sync_returns_403_for_non_admin_user`. | Gắn dependency `AdminUser` / `Depends(require_role("admin"))` vào route `POST /api/v1/exchange-rates/sync` trong PR sửa backend riêng. |
| **`FE-CONTRACT-01/02`** (`tests/unit/frontend/test_frontend_security_contract.py`) | **Medium** | 2 ca sẵn có thất bại từ lần đo 2026-12-07: `test_frontend_attachment_upload_validates_type_and_10mb_limit` và `test_frontend_avoids_unsafe_dom_sinks`. | Rà soát và đồng bộ frontend trước khi bật chặn merge bắt buộc trên `main`. |
| **`FE-GAP-01..06`** (`-m frontend_gap`) | **Tracked** | Các hạng mục đồng bộ FE đang theo dõi (gồm `FE-GAP-01` đọc `Retry-After` khi 429, `FE-GAP-02` password policy phía client, `FE-GAP-03` ẩn nút sync cho non-admin, `FE-GAP-04` guard system subcategory, `FE-GAP-05` lưu JWT trong `localStorage`, `FE-GAP-06` runner test JS). | Chạy ở bước thông tin `continue-on-error: true` trong `security-qa-ci.yml` để hiển thị minh bạch trên mỗi lần chạy CI. |

---

## Phần 6 — Bằng chứng Vận hành `sim-3vm` (`TC-INF-05`, `TC-INF-07`, `TC-INF-09…15` — đo ngày 2026-12-07)

### Thao tác đã chạy trên `sim-3vm`

```powershell
# 1. TC-INF-12: Build 4 image, kiểm tra cấu hình Compose và user non-root
docker compose --env-file deploy/sim-3vm/.env.example -f deploy/sim-3vm/docker-compose.yml config --quiet
docker compose --env-file deploy/vm1-frontend/.env.example -f deploy/vm1-frontend/docker-compose.yml config --quiet
docker compose --env-file deploy/vm2-backend/.env.example -f deploy/vm2-backend/docker-compose.yml config --quiet
docker compose --env-file deploy/vm3-data/.env.example -f deploy/vm3-data/docker-compose.yml config --quiet
docker compose -f deploy/sim-3vm/docker-compose.yml exec -T vm2-api id

# 2. TC-INF-07: Kiểm tra trạng thái migration và extension btree_gist
docker compose -f deploy/sim-3vm/docker-compose.yml ps -a
docker compose -f deploy/sim-3vm/docker-compose.yml exec -T vm2-api alembic current

# 3. TC-INF-09: Kiểm tra không theo dõi tệp .env thật hay bản backup trong Git
git ls-files
git check-ignore -v deploy/sim-3vm/.env db/backup/archives/
```

### Kết quả thực tế (`sim-3vm`)

| Mã ca | Hạng mục kiểm tra | Đầu ra thực tế ghi nhận | Trạng thái |
|---|---|---|---|
| `TC-INF-05` | MinIO Console `9001` không publish | `vm3-minio` chạy `--console-address "127.0.0.1:9001"`, `Ports={"9000/tcp":null}`; probe từ host tới `127.0.0.1:9001` → `CLOSED (TimeoutError)` | **Đạt** (`sim-3vm`) |
| `TC-INF-07` | Alembic migration & `btree_gist` | `sim-3vm-vm2-migrate-1` → `Exited (0)`; `alembic current` → `0013_oauth_accounts (head)`; `btree_gist` → `INSTALLED (v1.7)` | **Đạt** (`sim-3vm`) |
| `TC-INF-09` | Vệ sinh bí mật & `.gitignore` | `git ls-files` có `0` tệp `.env` thật, `0` tệp `.key`/`.pem`; `deploy/sim-3vm/.env` bị bỏ qua bởi `.gitignore:27:**/.env`; `deploy/*/certs/.gitignore` chặn toàn bộ private key/cert; `db/backup/archives/` bị bỏ qua | **Đạt** |
| `TC-INF-10` | Chính sách CORS (`CORS_ORIGINS=["http://localhost:8080"]`) | `OPTIONS /api/v1/auth/login` với `Origin: http://localhost:8080` → `200`, `Access-Control-Allow-Origin: http://localhost:8080`. Với `Origin: https://evil.attacker.example`: `OPTIONS` → `400`, `ACAO=None`; `GET /api/v1/auth/providers` → `200`, `ACAO=None` (không trả `*`) | **Đạt** (`sim-3vm`) |
| `TC-INF-11` | Phản hồi lỗi, security headers & `DEBUG=false` | `GET /api/v1/transactions/not-a-valid-uuid` → `422`, `has_traceback=False`; đủ `nosniff`, `DENY`, `no-referrer`, `Permissions-Policy`; `/api/v1/auth/providers` có `Cache-Control: no-store`, `Server: nginx`; `/docs`, `/redoc`, `/openapi.json` → `404` | **Đạt** (`sim-3vm`) |
| `TC-INF-12` | Đóng gói Docker, `.env.example` & non-root | Build thành công 4 image (`vm1-nginx`, `vm2-api`, `vm2-migrate`, `vm3-backup`, exit `0`); cả 4 tệp Compose qua `config --quiet`; `vm2-api` chạy dưới `uid=999(appuser)` | **Đạt** (`sim-3vm`) |
| `TC-INF-14` | HTTPS / TLS trên VM1 & Cloudflare Tunnel | Đã hoàn thiện Nginx TLS 1.2/1.3 (`frontend/nginx-tls.conf.template`), hỗ trợ cả 3 chế độ chứng chỉ (Let's Encrypt Certbot, Cloudflare Origin CA, Self-Signed SAN script) và profile `--profile tunnel` (`docs/deploy.md`); chờ domain/VM thật để chạy nghiệm thu cuối | **Sẵn sàng chạy** |
| `TC-INF-15` | CD tự động (`.github/workflows/deploy.yml`) | Đã hoàn thiện 3 job (`pre-deploy-gate`, `deploy-sim-3vm`, `deploy-three-vm-ssh`) gồm smoke check HTTPS/HSTS/301 khi `TLS_ENABLED=true`; chờ bật self-hosted runner hoặc 3 VM SSH để chạy thực tế | **Sẵn sàng chạy** |

---

## Phần 7 — Kết luận & Khung ký xác nhận của M1

- **Kết luận:** Hệ thống Production CI/CD (`ci-basic.yml` + `security-qa-ci.yml`) đã đạt chuẩn production (OWASP CI/CD Top 10, SAST/SCA/Secrets/Trivy IaC & Container/4-Tier QA/DAST Runtime Probe), phủ đủ 18 nhóm Pentest + 33 lỗ hổng tối thiểu + OWASP Top 10:2025. Ghi nhận rõ 1 lỗi BFLA ứng dụng trên `POST /api/v1/exchange-rates/sync` và 2 lỗi FE contract sẵn có cần đóng trước khi mở release production trên `main`.

| Vai trò | Họ và tên | Kết quả rà soát | Ngày xác nhận | Chữ ký / Ghi chú |
|---|---|---|---|---|
| Người thực hiện (M4 — DevOps/QA) | Bùi Tiến Thành | Đạt hạ tầng CI/CD & Pentest Automation (`2026-12-09`) | `2026-12-09` | Ghi nhận mở `PENTEST-03` (`exchange-rates/sync`) & `FE-GAP-01..06` |
| Người xác nhận (M1 — Tech Lead) | Thắng | _Chờ rà soát_ | `YYYY-MM-DD` | |
