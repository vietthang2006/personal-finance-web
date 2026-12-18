# 3-VM Infrastructure, Backup/Restore, Security Hardening, CD & Cloudflare Tunnel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Triển khai trọn bộ hạ tầng mô phỏng 3 VM trên Docker Desktop (`sim-3vm`) kèm bộ cấu hình sẵn cho 3 VM thật (`vm1-frontend`, `vm2-backend`, `vm3-data`), backup/restore tự động PostgreSQL + MinIO, bảo mật vận hành (CORS động, MinIO S3, firewall/network isolation, secret scan), Cloudflare Tunnel HTTPS và GitHub Actions CD.

**Architecture:** Mở rộng cấu hình Backend (`CORS_ORIGINS`, `MinIO` S3 storage có fallback local disk cho test), đóng gói `backend/Dockerfile` và `frontend/Dockerfile` (Nginx reverse proxy), dựng mạng cô lập 2 tầng (`fe_be_net` + `be_data_net` `internal: true`) trong `deploy/sim-3vm/`, đồng thời sinh bộ `deploy/vm{1,2,3}` + `db/backup/{backup.sh,restore.sh}` + `.github/workflows/deploy.yml` và chạy kiểm chứng thực tế trên Docker Desktop.

**Tech Stack:** Docker, Docker Compose v2, PostgreSQL 17 (`btree_gist`), MinIO (`RELEASE.2025-04-22T22-12-26Z`), FastAPI + Uvicorn + Alembic + `minio==7.2.20`, React 19 + Vite 8 + Nginx `1.27-alpine`, Cloudflare Tunnel (`cloudflared`), GitHub Actions, Pytest.

**Spec:** [2026-12-07-3vm-deploy-cd-tunnel-design.md](file:///f:/VScode_workspace/github_project/personal-finance-web/docs/superpowers/specs/2026-12-07-3vm-deploy-cd-tunnel-design.md)

## Global Constraints

- PostgreSQL 17 (`postgres:17`) với extension `btree_gist`; mọi migration chạy bằng `alembic upgrade head` từ `backend/alembic/`.
- Frontend (`frontend/src/shared/api/client.js`) đọc `VITE_API_URL` (mặc định `/api/v1`) và Nginx phải hỗ trợ upload tối đa `11m` (`client_max_body_size 11m`).
- Không commit `.env`, file backup `.dump`/`.tar.gz`, khóa bí mật hoặc mật khẩu thật vào Git; mọi `.env.example` chỉ dùng placeholder rõ ràng khớp `.gitleaks.toml`.
- Container `backend` và `frontend` không hardcode secret trong image; `backend` chạy với non-root user `appuser` và mặc định `UVICORN_WORKERS=1` để giữ nguyên behavior rate-limiter in-memory.
- Các test hiện có (`tests/unit`, `tests/integration`, `tests/system`, `tests/acceptance`) phải tiếp tục pass sau mọi chỉnh sửa BE.

## Review Focus

1. **CORS env parsing trong Pydantic Settings:** Truyền `CORS_ORIGINS=https://app.example.com,http://localhost:8080` (CSV) hoặc JSON array qua `.env` của Docker Compose đều phải parse sạch và từ chối wildcard `"*"` khi `allow_credentials=True`.
2. **Tương thích `AttachmentService.__new__` trong unit tests:** `backend/tests/transactions/test_attachment_service.py` khởi tạo service qua `__new__` mà không chạy `__init__`; mọi truy cập `self.minio_client` phải dùng `getattr(self, "minio_client", None)` để không gây `AttributeError`.
3. **Rò rỉ kết nối MinIO khi stream download:** Khi `download_transaction_attachment` trả `StreamingResponse` từ `minio_client.get_object(...)`, iterator/background task phải luôn gọi `obj.close()` và `obj.release_conn()` ngay cả khi client ngắt kết nối giữa chừng.
4. **Đóng gói build context Backend:** `requirements.txt` nằm ở root repo trong khi `app/` và `alembic/` nằm trong `backend/`; `backend/Dockerfile` phải dùng build context ở root repo (`.`) và loại trừ `.venv/`, `node_modules/`, `.git/`, `.env` qua `.dockerignore`.
5. **Restore sang DB khác không ghi đè nhầm DB đang chạy:** `restore.sh` phải nhận biến `TARGET_DB` tường minh (hoặc mặc định sang DB kiểm chứng riêng `pfw_restore_verify`) và đối chiếu số dòng từng bảng nghiệp vụ + MinIO object count trước khi báo đạt.

---

### Task 1: Thêm `CORS_ORIGINS` động vào Backend Config và FastAPI App

**Files:**
- Modify: `backend/app/core/config.py:34-103`
- Modify: `backend/app/main.py:16-70`
- Modify: `backend/.env.example:1-38`
- Test: `tests/unit/backend/identity/test_cors_config.py`

**Interfaces:**
- Produces: `Settings.cors_origins: list[str]` (chấp nhận `list[str]` hoặc `str` dạng JSON/CSV, cấm `"*"`), `create_app(*, debug: bool | None = None, cors_origins: list[str] | None = None) -> FastAPI`.

- [ ] **Step 1: Write the failing test**

Tạo `tests/unit/backend/identity/test_cors_config.py`:
```python
import pytest

from app.core.config import Settings
from app.main import create_app


def test_settings_cors_origins_parses_csv_and_json_and_rejects_wildcard() -> None:
    csv_cfg = Settings(
        secret_key="unit-test-secret-key-at-least-32-chars",
        cors_origins="https://finp.example.com, http://localhost:8080",
    )
    assert csv_cfg.cors_origins == ["https://finp.example.com", "http://localhost:8080"]

    json_cfg = Settings(
        secret_key="unit-test-secret-key-at-least-32-chars",
        cors_origins='["https://app.finp.example.com"]',
    )
    assert json_cfg.cors_origins == ["https://app.finp.example.com"]

    with pytest.raises(ValueError, match="wildcard"):
        Settings(
            secret_key="unit-test-secret-key-at-least-32-chars",
            cors_origins=["*"],
        )


def test_create_app_uses_configured_cors_origins() -> None:
    from fastapi.testclient import TestClient

    app = create_app(debug=False, cors_origins=["https://finp.example.com"])

    @app.get("/health")
    def _health() -> dict[str, str]:
        return {"status": "ok"}

    client = TestClient(app)
    ok_resp = client.options(
        "/api/v1/auth/login",
        headers={"Origin": "https://finp.example.com", "Access-Control-Request-Method": "POST"},
    )
    bad_resp = client.get("/health", headers={"Origin": "https://evil.example.com"})
    assert ok_resp.headers.get("access-control-allow-origin") == "https://finp.example.com"
    assert bad_resp.headers.get("access-control-allow-origin") is None
```

- [ ] **Step 2: Run test to verify it fails**

Run: `.venv\Scripts\python.exe -m pytest tests/unit/backend/identity/test_cors_config.py -v`  
Expected: FAIL vì `Settings` chưa có `cors_origins` và `create_app` chưa nhận `cors_origins`.

- [ ] **Step 3: Implement `cors_origins` validator in `backend/app/core/config.py` and wire into `backend/app/main.py`**

- Trong `backend/app/core/config.py`: thêm field `cors_origins: Annotated[list[str], NoDecode]` (dùng `pydantic_settings.NoDecode` để `pydantic-settings` không ép JSON decode trước validator khi gặp CSV), mặc định `["http://localhost:5173", "http://127.0.0.1:5173"]`, và `@field_validator("cors_origins", mode="before")` parse JSON array hoặc CSV, trim whitespace, loại phần tử rỗng, raise `ValueError` nếu chứa `"*"`.
- Trong `backend/app/main.py`: cập nhật `create_app(*, debug: bool | None = None, cors_origins: list[str] | None = None) -> FastAPI`, truyền `allow_origins = settings.cors_origins if cors_origins is None else cors_origins`.
- Trong `backend/.env.example`: thêm `CORS_ORIGINS=["http://localhost:5173","http://127.0.0.1:5173"]`.

- [ ] **Step 4: Run test to verify it passes**

Run: `.venv\Scripts\python.exe -m pytest tests/unit/backend/identity/test_cors_config.py tests/unit/backend/identity/test_auth_security_hardening.py -v`  
Expected: PASS toàn bộ.

- [ ] **Step 5: Commit**

```bash
git add backend/app/core/config.py backend/app/main.py backend/.env.example tests/unit/backend/identity/test_cors_config.py
git commit -m "feat(backend): configure CORS_ORIGINS dynamically from settings"
```

---

### Task 2: Tích hợp MinIO S3 cho `AttachmentService` (giữ fallback Local Disk)

**Files:**
- Modify: `backend/app/core/config.py`
- Modify: `backend/app/services/attachment_service.py:33-191`
- Modify: `backend/app/api/deps.py:288-298`
- Modify: `backend/app/api/v1/transactions.py:235-255`
- Modify: `backend/.env.example`
- Test: `tests/unit/backend/transactions/test_attachment_minio.py`

**Interfaces:**
- Consumes: `Settings.minio_enabled`, `Settings.minio_endpoint`, `Settings.minio_access_key`, `Settings.minio_secret_key`, `Settings.minio_bucket`, `Settings.minio_secure` từ `app.core.config`.
- Produces:
  - `AttachmentService(..., minio_client: Any | None = None, minio_bucket: str | None = None)`
  - `AttachmentService.get_attachment(...) -> tuple[TransactionAttachment, Path | BinaryStreamHandle]` hoặc phương thức helper `open_attachment_download(user_id, transaction_id, attachment_id) -> tuple[TransactionAttachment, Path | None, Any | None]` (giữ nguyên chữ ký `get_attachment` cho các caller/test hiện tại nếu trả `Path` khi local, hoặc cập nhật endpoint dùng `open_attachment_download`).

- [ ] **Step 1: Write the failing test**

Tạo `tests/unit/backend/transactions/test_attachment_minio.py`:
```python
from io import BytesIO
from types import SimpleNamespace
from unittest.mock import Mock
from uuid import uuid4

import pytest

from app.services.attachment_service import AttachmentService, AttachmentValidationError


def test_attachment_service_uploads_downloads_and_deletes_via_minio_client(tmp_path) -> None:
    user_id = uuid4()
    tx_id = uuid4()
    att_id = uuid4()
    fake_minio = Mock()
    fake_minio.bucket_exists.return_value = True

    stored_bytes = b"%PDF-1.4\nminio receipt"
    fake_obj = Mock()
    fake_obj.stream.return_value = iter([stored_bytes])
    fake_minio.get_object.return_value = fake_obj

    tx_repo = Mock()
    tx_repo.get_by_id.return_value = SimpleNamespace(id=tx_id, user_id=user_id)
    att_repo = Mock()
    att_repo.db = Mock()
    att_repo.list_by_transaction.return_value = []

    service = AttachmentService(
        db=att_repo.db,
        attachment_repo=att_repo,
        transaction_repo=tx_repo,
        storage_dir=tmp_path,
        minio_client=fake_minio,
        minio_bucket="attachments",
    )

    created = service.upload_attachment(
        user_id=user_id,
        transaction_id=tx_id,
        file_name="invoice.pdf",
        mime_type="application/pdf",
        content=stored_bytes,
    )
    assert created.storage_key.startswith(f"u/{user_id}/{tx_id}/")
    fake_minio.put_object.assert_called_once()

    att_repo.get_by_id.return_value = SimpleNamespace(
        id=att_id,
        transaction_id=tx_id,
        storage_key=created.storage_key,
        file_name="invoice.pdf",
        mime_type="application/pdf",
    )
    att, path_or_none, stream_obj = service.open_attachment_download(user_id, tx_id, att_id)
    assert path_or_none is None
    assert stream_obj is fake_obj
    assert att.file_name == "invoice.pdf"

    service.delete_attachment(user_id, tx_id, att_id)
    fake_minio.remove_object.assert_called_once_with("attachments", created.storage_key)


def test_attachment_service_minio_rejects_traversal_key(tmp_path) -> None:
    user_id = uuid4()
    tx_id = uuid4()
    att_id = uuid4()
    fake_minio = Mock()
    tx_repo = Mock()
    tx_repo.get_by_id.return_value = SimpleNamespace(id=tx_id, user_id=user_id)
    att_repo = Mock()
    att_repo.db = Mock()
    att_repo.get_by_id.return_value = SimpleNamespace(
        id=att_id, transaction_id=tx_id, storage_key="../../etc/passwd"
    )

    service = AttachmentService(
        db=att_repo.db,
        attachment_repo=att_repo,
        transaction_repo=tx_repo,
        storage_dir=tmp_path,
        minio_client=fake_minio,
        minio_bucket="attachments",
    )
    with pytest.raises(AttachmentValidationError):
        service.open_attachment_download(user_id, tx_id, att_id)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `.venv\Scripts\python.exe -m pytest tests/unit/backend/transactions/test_attachment_minio.py -v`  
Expected: FAIL với `TypeError: AttachmentService.__init__() got an unexpected keyword argument 'minio_client'`.

- [ ] **Step 3: Implement MinIO support with local disk fallback**

- `backend/app/core/config.py`: thêm `minio_enabled: bool = False`, `minio_endpoint: str = "localhost:9000"`, `minio_access_key: str | None = None`, `minio_secret_key: SecretStr | None = None`, `minio_bucket: str = "attachments"`, `minio_secure: bool = False`.
- `backend/app/services/attachment_service.py`:
  - Thêm `minio_client: Any | None = None, minio_bucket: str | None = None` vào `__init__`; khi `minio_client is None`, tạo thư mục `storage_dir` như cũ.
  - Helper `_validate_object_key(storage_key)`: chặn `..`, backslash, leading `/`, hoặc chuỗi rỗng.
  - Khi `getattr(self, "minio_client", None) is not None`:
    - `upload_attachment`: dùng `storage_key = f"u/{user_id}/{transaction_id}/{uuid4().hex}_{safe_name}"`, đảm bảo bucket tồn tại (`bucket_exists` -> `make_bucket`), `put_object(bucket, storage_key, io.BytesIO(content), length=size_bytes, content_type=validated_mime)`. Nếu DB commit lỗi thì `remove_object`.
    - `open_attachment_download`: kiểm tra `_validate_object_key`, gọi `get_object(bucket, storage_key)` (map `S3Error` mã `NoSuchKey`/`NoSuchBucket` -> `AttachmentNotFoundError`), trả `(attachment, None, obj)`.
    - `delete_attachment`: xóa DB trước rồi `remove_object` (bỏ qua `S3Error` nếu object đã không tồn tại).
  - Khi `getattr(self, "minio_client", None) is None`: `open_attachment_download` ủy quyền sang `get_attachment` và trả `(attachment, file_path, None)`.
- `backend/app/api/deps.py`: tạo singleton helper `_get_minio_client()` (dựa trên `settings.minio_enabled` + `minio.Minio(...)`), truyền vào `AttachmentService` trong `get_attachment_service()`.
- `backend/app/api/v1/transactions.py`: `download_transaction_attachment` gọi `attachment_service.open_attachment_download(...)`; nếu có `file_path` thì trả `FileResponse`, nếu có `stream_obj` thì trả `StreamingResponse` với generator bọc `try ... finally: stream_obj.close(); stream_obj.release_conn()` và header `Content-Disposition: attachment; filename="..."`.
- `backend/.env.example`: bổ sung block biến `MINIO_ENABLED=false`, `MINIO_ENDPOINT=...`, `MINIO_ACCESS_KEY=`, `MINIO_SECRET_KEY=`, `MINIO_BUCKET=attachments`, `MINIO_SECURE=false`.

- [ ] **Step 4: Run test to verify it passes**

Run: `.venv\Scripts\python.exe -m pytest tests/unit/backend/transactions/test_attachment_minio.py tests/unit/backend/transactions/test_attachment_service.py -v`  
Expected: PASS toàn bộ.

- [ ] **Step 5: Commit**

```bash
git add backend/app/core/config.py backend/app/services/attachment_service.py backend/app/api/deps.py backend/app/api/v1/transactions.py backend/.env.example tests/unit/backend/transactions/test_attachment_minio.py
git commit -m "feat(backend): support MinIO S3 attachment storage with local fallback"
```

---

### Task 3: Đóng gói Dockerfiles, `.dockerignore` và Nginx Reverse Proxy Template

**Files:**
- Create: `.dockerignore`
- Create: `backend/Dockerfile`
- Create: `frontend/Dockerfile`
- Create: `frontend/nginx.conf.template`

**Interfaces:**
- Produces:
  - Image backend (context: `.`, dockerfile: `backend/Dockerfile`, exposes `8000`, healthcheck `/health`, runs as `appuser`, configurable `UVICORN_WORKERS`).
  - Image frontend (context: `./frontend`, dockerfile: `frontend/Dockerfile`, exposes `80`, Nginx envsubst `${BACKEND_HOST}` và `${BACKEND_PORT}`).

- [ ] **Step 1: Create `.dockerignore` at repo root**

Loại trừ `.git`, `.venv`, `**/__pycache__`, `**/.pytest_cache`, `**/node_modules`, `frontend/dist`, `**/.env`, `!**/.env.example`, `uploads`, `backend/uploads`, `tests/result`, `CSDL WEB`, `docs`.

- [ ] **Step 2: Create `backend/Dockerfile`**

- Base `python:3.12-slim`, đặt `PYTHONDONTWRITEBYTECODE=1`, `PYTHONUNBUFFERED=1`, `PYTHONPATH=/app`.
- Cài `curl` hoặc dùng Python `urllib.request` trong `HEALTHCHECK` (tránh thêm gói hệ thống không cần thiết).
- `COPY requirements.txt .` -> `pip install --no-cache-dir -r requirements.txt`.
- `COPY backend/app ./app`, `COPY backend/alembic ./alembic`, `COPY backend/alembic.ini .`, `COPY backend/scripts ./scripts`.
- Tạo user không quyền root `appuser` (`groupadd`/`useradd`), tạo thư mục `/app/uploads/attachments` thuộc `appuser`, chuyển `USER appuser`.
- `EXPOSE 8000`
- `HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=5 CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3)"]`
- `CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers ${UVICORN_WORKERS:-1}"]`

- [ ] **Step 3: Create `frontend/nginx.conf.template` and `frontend/Dockerfile`**

- `frontend/nginx.conf.template`:
  - `listen 80;`
  - `server_tokens off;`
  - `client_max_body_size 11m;`
  - `location /api/` -> `proxy_pass http://${BACKEND_HOST}:${BACKEND_PORT};` + headers `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`.
  - `location = /nginx-health` -> `access_log off; return 200 "ok\n"; add_header Content-Type text/plain;`
  - `location /` -> `root /usr/share/nginx/html; try_files $uri $uri/ /index.html;`
- `frontend/Dockerfile`:
  - Stage 1 `node:22-alpine`: `COPY package.json package-lock.json ./` -> `npm ci` -> `COPY . .` -> `ARG VITE_API_URL=/api/v1` -> `ENV VITE_API_URL=$VITE_API_URL` -> `npm run build`.
  - Stage 2 `nginx:1.27-alpine`: `ENV BACKEND_HOST=vm2-api BACKEND_PORT=8000`, `COPY nginx.conf.template /etc/nginx/templates/default.conf.template`, `COPY --from=build /app/dist /usr/share/nginx/html`, `HEALTHCHECK` gọi `http://127.0.0.1/nginx-health`.

- [ ] **Step 4: Verify image builds locally on Docker Desktop**

Run:
- `docker build -f backend/Dockerfile -t pfw-backend:test .`
- `docker build -f frontend/Dockerfile -t pfw-frontend:test ./frontend`
Expected: Cả 2 build exit code 0; kiểm tra `docker run --rm pfw-backend:test id -u` khác `0`.

- [ ] **Step 5: Commit**

```bash
git add .dockerignore backend/Dockerfile frontend/Dockerfile frontend/nginx.conf.template
git commit -m "build(docker): add production Dockerfiles and Nginx reverse proxy template"
```

---

### Task 4: DB Init, Script Backup & Restore Tự Động (PostgreSQL + MinIO)

**Files:**
- Create: `db/init/01-init-extensions.sql`
- Create: `db/backup/backup.sh`
- Create: `db/backup/restore.sh`
- Create: `db/backup/crontab.vm3`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: Biến môi trường PostgreSQL (`PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`) và MinIO (`MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET`, `MINIO_SCHEME`).
- Produces:
  - `db/backup/backup.sh`: Tạo archive `pg_<db>_<ts>.dump` + `minio_<bucket>_<ts>.tar.gz` + `.sha256` trong `BACKUP_DIR`, xoay vòng giữ `RETENTION_DAYS` ngày.
  - `db/backup/restore.sh <pg_dump_file> [minio_tar_file]`: Khôi phục DB sang `TARGET_DB` (mặc định tạo/nạp DB kiểm chứng `pfw_restore_verify` hoặc DB chỉ định) và MinIO bucket `TARGET_BUCKET`, in bảng đối chiếu số dòng từng bảng + `btree_gist` + object count.

- [ ] **Step 1: Update `.gitignore` for backup artifacts**

Thêm `db/backup/archives/`, `backups/`, `*.dump`, `*.dump.sha256` vào `.gitignore`.

- [ ] **Step 2: Write `db/init/01-init-extensions.sql`**

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
```

- [ ] **Step 3: Write `db/backup/backup.sh`, `db/backup/restore.sh` và `db/backup/crontab.vm3`**

- Yêu cầu `set -euo pipefail`, tương thích chạy cả trên host VM3 (qua `docker exec` hoặc cài sẵn `pg_dump`/`mc`) lẫn chạy bên trong container backup (`postgres:17` + `mc` hoặc `docker compose run`).
- Thiết kế chuẩn hóa:
  - `backup.sh` hỗ trợ `BACKUP_MODE=docker` (gọi `docker exec` vào `$PG_CONTAINER` và chạy `minio/mc` container) hoặc `BACKUP_MODE=direct` (dùng `pg_dump` và `mc` trực tiếp trong container backup). Nhờ vậy cùng 1 script chạy được cả trên VM3 thật lẫn trong `sim-3vm`.
  - Tạo timestamp `YYYYMMDD_HHMMSS`, ghi `pg_${PGDATABASE}_${TS}.dump` bằng `pg_dump -Fc -Z 6`, đồng bộ bucket MinIO qua `mc mirror` rồi nén thành `minio_${MINIO_BUCKET}_${TS}.tar.gz`, xuất `.sha256`.
  - `restore.sh`: kiểm tra checksum `.sha256` (nếu có), tạo mới `TARGET_DB` nếu chưa tồn tại (hoặc clean schema nếu `DROP_BEFORE_RESTORE=true`), chạy `pg_restore --no-owner --no-privileges`, khôi phục MinIO bucket `TARGET_BUCKET`, rồi chạy SQL đối chiếu số dòng các bảng (`users`, `accounts`, `transactions`, `transfers`, `budgets`, `savings_goals`, `transaction_attachments`, `audit_logs`) và kiểm tra `btree_gist`.
  - `crontab.vm3`: mẫu `0 2 * * *` chạy `backup.sh` trên VM3 và ghi log `/var/log/pfw-backup.log`.

- [ ] **Step 4: Syntax-check shell scripts**

Run: `docker run --rm -v "${PWD}/db/backup:/scripts:ro" alpine:3.20 sh -c "apk add --no-cache bash && bash -n /scripts/backup.sh /scripts/restore.sh"`  
Expected: Exit code 0, không lỗi cú pháp.

- [ ] **Step 5: Commit**

```bash
git add .gitignore db/init/01-init-extensions.sql db/backup/backup.sh db/backup/restore.sh db/backup/crontab.vm3
git commit -m "feat(db): add PostgreSQL extension init and PostgreSQL+MinIO backup/restore scripts"
```

---

### Task 5: Tạo cấu hình triển khai `deploy/sim-3vm/` (Docker Desktop + Cloudflare Tunnel) và Bộ `deploy/vm{1,2,3}/` + UFW cho 3 VM thật

**Files:**
- Create: `deploy/sim-3vm/docker-compose.yml`
- Create: `deploy/sim-3vm/.env.example`
- Create: `deploy/vm1-frontend/docker-compose.yml`
- Create: `deploy/vm1-frontend/.env.example`
- Create: `deploy/vm1-frontend/ufw-setup.sh`
- Create: `deploy/vm2-backend/docker-compose.yml`
- Create: `deploy/vm2-backend/.env.example`
- Create: `deploy/vm2-backend/ufw-setup.sh`
- Create: `deploy/vm3-data/docker-compose.yml`
- Create: `deploy/vm3-data/.env.example`
- Create: `deploy/vm3-data/ufw-setup.sh`
- Modify: `.gitleaks.toml` (allowlist chỉ đường dẫn `deploy/**/.env.example` nếu cần để Gitleaks không báo false-positive placeholder)

**Interfaces:**
- Consumes: `backend/Dockerfile`, `frontend/Dockerfile`, `db/init/01-init-extensions.sql`, `db/backup/*.sh`.
- Produces:
  - `deploy/sim-3vm/docker-compose.yml` với services: `vm3-postgres`, `vm3-minio`, `vm2-migrate` (one-shot `alembic upgrade head`), `vm2-api`, `vm1-nginx`, `cloudflared` (profile `tunnel`), `vm3-backup` (profile `ops`, dùng để chạy `backup.sh`/`restore.sh`).
  - Bộ `deploy/vm1-frontend/`, `deploy/vm2-backend/`, `deploy/vm3-data/` kèm `ufw-setup.sh` đúng quy tắc `07-TECH-STACK.md` §8.2.

- [ ] **Step 1: Write `deploy/sim-3vm/docker-compose.yml` and `deploy/sim-3vm/.env.example`**

Chi tiết kỹ thuật quan trọng:
- Pin image versions rõ ràng: `postgres:17`, `minio/minio:RELEASE.2025-04-22T22-12-26Z`, `cloudflare/cloudflared:2025.4.0`.
- Mạng:
  - `fe_be_net`: `driver: bridge`
  - `be_data_net`: `driver: bridge`, `internal: true`
- `vm3-postgres`: chỉ nối `be_data_net`, không khai báo `ports:` ra host, mount `pgdata` + `../../db/init:/docker-entrypoint-initdb.d:ro`, có `healthcheck` (`pg_isready`).
- `vm3-minio`: chỉ nối `be_data_net`, không khai báo `ports:` ra host, `command: server /data --console-address "127.0.0.1:9001"`, mount `miniodata:/data`, có `healthcheck`.
- `vm2-migrate`: build từ `backend/Dockerfile`, chỉ nối `be_data_net`, `restart: "no"`, `depends_on` `vm3-postgres` healthy, chạy `alembic upgrade head`.
- `vm2-api`: build từ `backend/Dockerfile`, nối cả `fe_be_net` và `be_data_net`, không khai báo `ports:` ra host, `depends_on` `vm2-migrate` (`service_completed_successfully`), `vm3-postgres` (`service_healthy`), `vm3-minio` (`service_healthy`). Env truyền `DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS`, `FRONTEND_BASE_URL`, `MINIO_ENABLED=true`, `MINIO_ENDPOINT=vm3-minio:9000`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET`, `DEBUG=false`, `TRUSTED_PROXIES`.
- `vm1-nginx`: build từ `frontend/Dockerfile`, chỉ nối `fe_be_net`, publish `${VM1_HTTP_PORT:-8080}:80`, `BACKEND_HOST=vm2-api`, `BACKEND_PORT=8000`, `depends_on` `vm2-api` (`service_healthy`).
- `cloudflared` (`profiles: ["tunnel"]`): nối `fe_be_net`, `command: tunnel --no-autoupdate run --token ${CLOUDFLARE_TUNNEL_TOKEN}` (trong Zero Trust dashboard trỏ Public Hostname tới `http://vm1-nginx:80`).
- `vm3-backup` (`profiles: ["ops"]`): image `postgres:17` cài thêm hoặc dùng alpine/mc wrapper + Docker socket không cần thiết nếu chạy `BACKUP_MODE=direct` nối `be_data_net` với `PGHOST=vm3-postgres` và `MINIO_ENDPOINT=http://vm3-minio:9000` (dùng image nhẹ build inline hoặc multi-step cài `postgresql17-client` + `mc` trong `db/backup/Dockerfile` để không cần mount Docker socket!).
  -> **Quyết định sạch:** Thêm `db/backup/Dockerfile` (từ `alpine:3.20` cài `postgresql17-client`, `bash`, `curl`, `tar` + `minio-client` binary chính thức) để `vm3-backup` chạy độc lập, không cần mount `/var/run/docker.sock` (giảm rủi ro privilege escalation)!

- [ ] **Step 2: Write `deploy/vm1-frontend/`, `deploy/vm2-backend/`, `deploy/vm3-data/` + `ufw-setup.sh`**

- `vm3-data/docker-compose.yml`: `postgres:17` (expose `5432` cho UFW lọc từ `VM2_IP`), `minio` (`9000:9000`, console `127.0.0.1:9001`). `ufw-setup.sh` default deny incoming, allow `22` từ `ADMIN_CIDR`, allow `5432` & `9000` **chỉ** từ `VM2_IP`.
- `vm2-backend/docker-compose.yml`: `api` + `migrate` (`profiles: ["ops"]`), expose `8000` cho UFW lọc từ `VM1_IP`. `ufw-setup.sh` default deny incoming, allow `22` từ `ADMIN_CIDR`, allow `8000` **chỉ** từ `VM1_IP`.
- `vm1-frontend/docker-compose.yml`: `nginx` (`80:80`, `443:443` nếu dùng cert hoặc kèm `cloudflared` profile `tunnel`), `BACKEND_HOST=${VM2_IP}`. `ufw-setup.sh` default deny incoming, allow `22` từ `ADMIN_CIDR`, allow `80` & `443` từ anywhere.

- [ ] **Step 3: Validate Compose syntax & Gitleaks**

Run:
- `docker compose --env-file deploy/sim-3vm/.env.example -f deploy/sim-3vm/docker-compose.yml config --quiet`
- `docker compose --env-file deploy/vm1-frontend/.env.example -f deploy/vm1-frontend/docker-compose.yml config --quiet`
- `docker compose --env-file deploy/vm2-backend/.env.example -f deploy/vm2-backend/docker-compose.yml config --quiet`
- `docker compose --env-file deploy/vm3-data/.env.example -f deploy/vm3-data/docker-compose.yml config --quiet`
Expected: Tất cả exit code 0; không có secret thật trong repo.

- [ ] **Step 4: Commit**

```bash
git add deploy/ db/backup/Dockerfile .gitleaks.toml
git commit -m "feat(deploy): add 3-VM Docker Compose topology, sim-3vm, tunnel, and UFW scripts"
```

---

### Task 6: Tạo Workflow CD Tự Động (`.github/workflows/deploy.yml`)

**Files:**
- Create: `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: `deploy/sim-3vm/docker-compose.yml`, `deploy/vm{1,2,3}/docker-compose.yml`, các GitHub Secrets/Variables (`CD_DEPLOY_TARGET`, `VM1_HOST`, `VM2_HOST`, `VM_SSH_USER`, `VM_SSH_KEY`).
- Produces: Pipeline CD tự động khi push lên `main`, push tag `v*`, hoặc `workflow_dispatch`.

- [ ] **Step 1: Write `.github/workflows/deploy.yml`**

Cấu trúc gồm 3 job rõ ràng:
1. `pre-deploy-gate` (`runs-on: ubuntu-latest`):
   - Guard không có `.env` tracked trong Git.
   - `docker compose --env-file deploy/sim-3vm/.env.example -f deploy/sim-3vm/docker-compose.yml config --quiet`.
   - Fast Python compile & unit tests (`pytest -m "unit and not frontend_gap"`), Frontend `npm ci && npm run lint && npm run build`.
2. `deploy-sim-3vm` (`needs: pre-deploy-gate`, `if: (vars.CD_DEPLOY_TARGET == 'sim-3vm' || vars.CD_DEPLOY_TARGET == '') && vars.ENABLE_SELF_HOSTED_CD == 'true'`, `runs-on: [self-hosted, pfw-docker-desktop]`):
   - Chạy trên máy Windows có Docker Desktop + GitHub self-hosted runner.
   - Kiểm tra file `deploy/sim-3vm/.env` tồn tại tại máy host runner (nếu không báo lỗi hướng dẫn rõ).
   - `docker compose -f deploy/sim-3vm/docker-compose.yml build`
   - `docker compose -f deploy/sim-3vm/docker-compose.yml run --rm vm2-migrate`
   - `docker compose -f deploy/sim-3vm/docker-compose.yml up -d` (kích hoạt thêm `--profile tunnel` nếu `TUNNEL_ENABLED == 'true'`).
   - Smoke test: gọi `http://127.0.0.1:${VM1_HTTP_PORT:-8080}/api/v1/auth/providers` và `/nginx-health` trả 200.
3. `deploy-three-vm-ssh` (`needs: pre-deploy-gate`, `if: vars.CD_DEPLOY_TARGET == 'three-vm'`, `runs-on: ubuntu-latest`):
   - Build & push images lên `ghcr.io` (`vm1-frontend`, `vm2-backend`), sau đó SSH vào VM2 (chạy migration + pull & up backend) rồi VM1 (pull & up nginx).

*(Lưu ý: Dùng `ENABLE_SELF_HOSTED_CD == 'true'` để tránh workflow tự động fail đỏ GitHub Actions trên các push thường trước khi người dùng đăng ký self-hosted runner trên máy Windows.)*

- [ ] **Step 2: Validate YAML syntax**

Run: `.venv\Scripts\python.exe -c "import yaml; yaml.safe_load(open('.github/workflows/deploy.yml', encoding='utf-8')); print('YAML OK')"` (hoặc PyYAML/json check).
Expected: `YAML OK`.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/deploy.yml
git commit -m "ci(cd): add automated deployment workflow for sim-3vm and 3-VM targets"
```

---

### Task 7: Diễn tập toàn diện trên Docker Desktop & Thu thập minh chứng M4-10, M4-11, M4-12

**Files:**
- Create: `docs/deploy.md`
- Create: `docs/evidence/network-check.md`
- Create: `docs/evidence/restore.md`
- Create: `docs/evidence/security-checklist.md`
- Modify: `docs/test-plan.md` (cập nhật trạng thái các ca `TC-INF-*` và `TC-RST-*` đã kiểm chứng thực tế)

- [ ] **Step 1: Tạo `.env` runtime tạm/cục bộ cho `deploy/sim-3vm/.env` (gitignored) với secret mạnh sinh ngẫu nhiên và khởi chạy full stack**

Run:
- `docker compose -f deploy/sim-3vm/docker-compose.yml up -d --build`
- Kiểm tra `vm2-migrate` hoàn tất (`alembic upgrade head` -> `0013_oauth_accounts`).
- Kiểm tra `GET http://localhost:8080/` trả HTML React, `GET http://localhost:8080/api/v1/auth/providers` trả 200.

- [ ] **Step 2: Diễn tập kiểm tra mạng, cô lập cổng & bền vững dữ liệu (`M4-03`, `M4-10`)**

- Kiểm tra từ `vm1-nginx` sang `vm3-postgres:5432` và `vm3-minio:9000` -> **bị chặn / không resolve hoặc timeout** (`TC-INF-01`).
- Kiểm tra từ `vm2-api` sang `vm3-postgres:5432` và `vm3-minio:9000` -> **kết nối thành công** (`TC-INF-02`).
- Kiểm tra từ host Windows tới `localhost:5432`, `localhost:9000`, `localhost:9001`, `localhost:8000` -> **bị từ chối / không publish** (`TC-INF-03`, `TC-INF-05`).
- Đăng ký user, tạo ví, tạo giao dịch, **upload hóa đơn PDF/PNG** (kiểm tra object nằm trong MinIO bucket `attachments`), sau đó `docker compose -f deploy/sim-3vm/docker-compose.yml restart vm3-postgres vm3-minio`, xác nhận user/ví/giao dịch và file hóa đơn tải xuống vẫn còn nguyên (`TC-INF-06`).

- [ ] **Step 3: Diễn tập Backup & Restore sang DB/Bucket kiểm chứng (`M4-11`)**

- Chạy `vm3-backup` thực thi `/scripts/backup.sh` -> xác nhận sinh file `.dump` + `.tar.gz` + `.sha256`.
- Chạy `/scripts/restore.sh` khôi phục sang DB `pfw_restore_verify` và bucket `attachments-restore-verify` -> xác nhận số dòng từng bảng khớp 100%, `btree_gist` tồn tại, số object MinIO khớp 100% (`TC-RST-0`, `TC-RST-1`).

- [ ] **Step 4: Diễn tập Bảo mật vận hành (`M4-12`) & Chạy lại Full Regression Unit/System Tests**

- Test CORS preflight & request thực với `Origin` hợp lệ (khớp `CORS_ORIGINS` trong `.env`) vs `Origin: https://evil.attacker.example` (`TC-INF-10`).
- Test response lỗi 404/422 qua `http://localhost:8080/api/...` xác nhận header bảo mật + không lộ stack trace (`TC-INF-11`), `/docs` và `/openapi.json` trả 404 (`DEBUG=false`).
- Quét `git status`, `git ls-files | Select-String "\.env$"`, và quét secret trong mã/lịch sử (`TC-INF-09`).
- Chạy `pytest tests/unit/backend/identity/test_cors_config.py tests/unit/backend/transactions/test_attachment_minio.py tests/unit/backend/transactions/test_attachment_service.py` để xác nhận pass.

- [ ] **Step 5: Ghi tài liệu `docs/deploy.md`, `docs/evidence/{network-check.md,restore.md,security-checklist.md}` và cập nhật `docs/test-plan.md`**

- `docs/deploy.md`: Hướng dẫn chạy `deploy/sim-3vm/`, cấu hình Cloudflare Tunnel (`CLOUDFLARE_TUNNEL_TOKEN` + Zero Trust Public Hostname -> `http://vm1-nginx:80`), cài đặt GitHub Actions Self-hosted Runner trên Windows để chạy CD, và quy trình triển khai lên 3 VM thật (`deploy/vm1-frontend`, `deploy/vm2-backend`, `deploy/vm3-data`) + cron backup + chữ ký nghiệm thu M4-12.
- Ghi đầy đủ log/kết quả thực tế (không che giấu, không chép kết quả mong đợi) vào 3 file `docs/evidence/`.

- [ ] **Step 6: Commit**

```bash
git add docs/deploy.md docs/evidence/ docs/test-plan.md
git commit -m "docs(deploy): add 3-VM deployment guide, Cloudflare Tunnel/CD docs, and verification evidence"
```

---

## Self-Review Checklist

- **Spec coverage:** Đủ 100% yêu cầu từ design doc (`CORS_ORIGINS`, MinIO S3 + local fallback, Dockerfiles, Nginx, `db/init` + `backup.sh`/`restore.sh`/`crontab.vm3`, `sim-3vm` + `cloudflared` tunnel, `vm1/vm2/vm3` + UFW, `.github/workflows/deploy.yml`, `docs/deploy.md` + `docs/evidence/`).
- **No placeholders / no ambiguity:** Mọi file path, signature, env key, lệnh kiểm tra đều cụ thể theo codebase hiện có.
- **Type & interface consistency:** `Settings.cors_origins`, `Settings.minio_*`, `AttachmentService.open_attachment_download`, và tên service Compose (`vm1-nginx`, `vm2-api`, `vm2-migrate`, `vm3-postgres`, `vm3-minio`, `vm3-backup`, `cloudflared`) nhất quán xuyên suốt các task.
