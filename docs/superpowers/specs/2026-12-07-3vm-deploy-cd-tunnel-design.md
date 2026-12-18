# Design Doc: Mảng 3 — Hạ tầng 3 VM (Docker Desktop Simulation + 3-VM Ready), Backup/Restore, Bảo mật vận hành, CD & Cloudflare Tunnel

**Ngày:** 2026-12-07  
**Phạm vi Issue:** `M4-03`, `M4-10`, `M4-11`, `M4-12`, `M4-14`, `M4-15`  
**Trạng thái:** Chờ người dùng phê duyệt trước khi triển khai  

---

## 1. Mục tiêu & Ngữ cảnh

Triển khai trọn vẹn Mảng 3 (DevOps / SysAdmin) cho hệ thống `personal-finance-web` (FastAPI + React/Vite + PostgreSQL 17 + MinIO), đáp ứng hai mục tiêu song song:
1. **Kiểm tra sản phẩm & vận hành ngay trên máy Windows bằng Docker Desktop (Phương án C):** Dựng mô hình mô phỏng 3 tầng mạng cô lập (`vm1-nginx` → `vm2-api` → `vm3-postgres` + `vm3-minio`), có tùy chọn public qua **Cloudflare Tunnel (`cloudflared`)** dùng tên miền sẵn có với HTTPS, và pipeline **CD tự động** qua GitHub Actions self-hosted runner.
2. **Sẵn sàng chuyển giao lên 3 VM thật (`rule.md` mục V):** Tái sử dụng 100% Dockerfile, Nginx config, Alembic migration, script backup/restore và cấu hình từng VM (`deploy/vm1-frontend`, `deploy/vm2-backend`, `deploy/vm3-data` + script UFW) để khi có 3 VPS/VirtualBox chỉ cần cấu hình `.env` và chạy.

### Non-goals & Lưu ý tuân thủ quy chế
- **Docker Desktop simulation không thay thế 3 VM thật khi bảo vệ cuối kỳ** (`rule.md` mục V.1 quy định 3 HĐH khách và 3 IP riêng). Tài liệu `docs/deploy.md` và `docs/evidence/` sẽ ghi rõ ranh giới giữa kết quả chạy trên Docker Desktop (`sim-3vm`) và các bước chạy trên 3 VM thật.
- Không phá vỡ bất kỳ test nào trong bộ `tests/` hiện tại (unit/integration/system/acceptance chạy trên `pfw_test` và local temp dir).

---

## 2. Approaches đã xem xét

1. **Giữ nguyên 100% BE + chỉ bọc Docker Compose:**
   - *Ưu:* Không chạm mã Python.
   - *Nhược:* Hóa đơn đính kèm vẫn nằm ở local disk trên VM2 (`uploads/attachments`), khiến MinIO trên VM3 rỗng và không kiểm chứng được backup/restore MinIO (`M4-10`/`M4-11`); CORS hardcode `localhost:5173` nên không cấu hình được domain thật từ `.env` (`M4-12`).
2. **Dựng 3 VM VirtualBox ngay trên Windows:**
   - *Ưu:* Đúng 3 kernel riêng.
   - *Nhược:* Máy hiện trống 2.6 GB RAM và chưa cài VirtualBox, người dùng đã chọn dùng Docker Desktop trước để kiểm tra sản phẩm.
3. **Phương án C + Vá tối thiểu 2 điểm BE (`CORS_ORIGINS` + MinIO S3 với fallback local disk) + Bộ 3-VM Ready + CD + Cloudflare Tunnel *(Được chọn)*:**
   - *Ưu:* Chạy ngay trên Docker Desktop, kiểm thử được trọn vẹn luồng thật (Nginx → API → Postgres 17 + MinIO), bật được tên miền HTTPS qua Cloudflare Tunnel không cần mở port router, và CD tự động mỗi lần sửa code. Khi lên 3 VM thật không phải viết lại hạ tầng.

---

## 3. Kiến trúc hệ thống

### 3.1. Mô hình mạng & Cô lập trên Docker Desktop (`deploy/sim-3vm`)

```text
Internet / Tên miền (HTTPS)
   │
   ▼
[cloudflared] (optional profile: tunnel)
   │  http://vm1-nginx:80
   ▼
Trình duyệt host (:8080) ──▶ [vm1-nginx] (Nginx 1.27-alpine + React dist)
                                │
                                │ network: fe_be_net (bridge)
                                ▼ (:8000)
                            [vm2-api] (FastAPI + Uvicorn non-root)
                                │
                                │ network: be_data_net (bridge, internal: true)
                       ┌────────┴────────┐
                       ▼ (:5432)         ▼ (:9000)
               [vm3-postgres]      [vm3-minio]
             (postgres:17 +       (MinIO RELEASE.2025-04-22,
              btree_gist init)     console 127.0.0.1:9001 không publish)
```

- **Quy tắc cô lập:**
  - Chỉ `vm1-nginx` publish port ra host (`8080:80`). Khi dùng `cloudflared`, có thể dùng qua domain HTTPS hoặc `localhost:8080`.
  - `vm2-api` tham gia cả `fe_be_net` và `be_data_net`.
  - `vm3-postgres` và `vm3-minio` chỉ tham gia `be_data_net` (`internal: true`) → không có đường đi ra Internet và `vm1-nginx` không thể kết nối tới `5432` hoặc `9000` (`TC-INF-01`, `TC-INF-03`, `TC-INF-05`).
  - Các volume `pgdata` và `miniodata` đảm bảo dữ liệu sống sót sau khi dừng/khởi động lại container (`TC-INF-06`).

### 3.2. Thay đổi Backend (tối thiểu & tương thích ngược)

1. **`CORS_ORIGINS` động trong `Settings` (`backend/app/core/config.py`, `backend/app/main.py`):**
   - Thêm `cors_origins: list[str]` mặc định `["http://localhost:5173", "http://127.0.0.1:5173"]`.
   - Hỗ trợ đọc từ `.env` cả dạng JSON array (`["https://app.example.com"]`) lẫn CSV (`https://app.example.com,http://localhost:8080`), từ chối `"*"` khi `allow_credentials=True`.
   - `main.py` dùng `settings.cors_origins` thay cho list cứng.

2. **Tích hợp MinIO S3 vào `AttachmentService` (`backend/app/services/attachment_service.py`, `backend/app/api/deps.py`, `backend/app/api/v1/transactions.py`):**
   - Thêm cấu hình trong `Settings`: `minio_enabled: bool = False`, `minio_endpoint`, `minio_access_key`, `minio_secret_key`, `minio_bucket = "attachments"`, `minio_secure = False`.
   - Khi `MINIO_ENABLED=false` (mặc định khi dev/pytest): giữ nguyên lưu file trên đĩa cục bộ (`storage_dir`), tương thích 100% với `tests/conftest.py` và `AttachmentService.__new__(...)` trong unit test.
   - Khi `MINIO_ENABLED=true` (trong Docker/VM2): `get_attachment_service()` cấp `Minio` client cho `AttachmentService`, lưu object theo khóa `u/{user_id}/{transaction_id}/{uuid4().hex}_{safe_name}` (<= 512 ký tự) vào bucket `attachments`, stream tải về qua FastAPI `StreamingResponse` (đảm bảo đóng `response.close()` & `release_conn()`), và xóa object tương ứng khi xóa attachment hoặc rollback DB.

3. **Trusted Proxies & Worker count:**
   - Thêm `UVICORN_WORKERS` mặc định `1` trong Docker để tương thích limiter in-memory (`D-09`).
   - Đặt `TRUSTED_PROXIES` trong `.env.example` của `sim-3vm` và `vm2-backend` theo dải mạng Docker/VM1 để `X-Real-IP` từ Nginx được ghi nhận đúng.

### 3.3. Đóng gói Docker, Backup/Restore & Bảo mật vận hành

- **`backend/Dockerfile`**: Build context tại root repo để cài `requirements.txt`, copy `backend/app`, `backend/alembic`, `backend/alembic.ini`, `backend/scripts`; chạy non-root `appuser`; `HEALTHCHECK` gọi `/health`.
- **`frontend/Dockerfile` + `frontend/nginx.conf.template`**: Multi-stage `node:22-alpine` build với `VITE_API_URL=/api/v1` → `nginx:1.27-alpine`; `client_max_body_size 11m`; proxy `/api/` tới `http://${BACKEND_HOST}:${BACKEND_PORT}`; fallback SPA `try_files $uri $uri/ /index.html`.
- **`db/init/01-init-extensions.sql`**: `CREATE EXTENSION IF NOT EXISTS btree_gist;`.
- **`db/backup/backup.sh` & `restore.sh` & `crontab.vm3`**:
  - `backup.sh`: `pg_dump -Fc -Z 6` + sao lưu toàn bộ bucket `attachments` từ MinIO + ghi `.sha256` + dọn bản cũ theo `RETENTION_DAYS`.
  - `restore.sh`: Khôi phục sang DB/bucket đích (`pg_restore` + `mc mirror --overwrite`) và tự động đối chiếu `btree_gist`, số dòng từng bảng nghiệp vụ và số đối tượng MinIO.
- **Bảo mật vận hành (`M4-12`):**
  - Không commit `.env`, dump DB, hay secret vào Git; bổ sung `.gitignore` cho thư mục backup runtime (`db/backup/archives/`, `backups/`).
  - Bổ sung `.gitleaks.toml` allowlist nếu cần cho placeholder mới trong `deploy/**/.env.example`.
  - Diễn tập kiểm tra cổng, CORS (`Origin` hợp lệ vs `Origin` lạ), lỗi 4xx/5xx không lộ stack trace, và quét Gitleaks.

### 3.4. CD & Cloudflare Tunnel (`M4-14`, `M4-15`)

- **Cloudflare Tunnel:** Service `cloudflared` nằm trong `deploy/sim-3vm/docker-compose.yml` dưới `profiles: ["tunnel"]`, đọc `CLOUDFLARE_TUNNEL_TOKEN` từ `.env`, trỏ ingress trong Cloudflare Zero Trust về `http://vm1-nginx:80`. Không mở port router, có HTTPS tự động.
- **GitHub Actions CD (`.github/workflows/deploy.yml`):**
  - Trigger: `push` vào `main` (hoặc `push` tag `v*`, hoặc `workflow_dispatch`).
  - Job `pre-deploy-check`: kiểm tra `docker compose config`, backend unit/smoke check, frontend build check.
  - Job `deploy-sim-3vm` (trên `self-hosted` runner tại máy Windows chạy Docker Desktop): `docker compose ... build`, chạy `alembic upgrade head`, `up -d`, và kiểm tra `/health` + HTTP 200 từ `vm1-nginx`.
  - Job `deploy-three-vm-ssh` (chỉ kích hoạt khi cấu hình biến `CD_DEPLOY_TARGET=three-vm` + SSH secrets): mẫu deploy tự động lên 3 VM thật qua SSH.
