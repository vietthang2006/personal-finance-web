# Hướng dẫn Triển khai & Vận hành (`personal-finance-web`)

Phạm vi Issue: **M4-03**, **M4-10**, **M4-11**, **M4-12**, **M4-14**, **M4-15** · Chuẩn đối chiếu: `CSDL WEB/07-TECH-STACK.md` (§8–§9), `rule.md` (§IV.3, §V) và `docs/test-plan.md` (`TC-INF-*`, `TC-RST-*`).

---

## 1. Kiến trúc 3 tầng / 3 VM

Hệ thống gồm 3 tầng tách biệt: **Frontend / Reverse Proxy (VM1)** → **Backend API (VM2)** → **Dữ liệu PostgreSQL 17 + MinIO S3 (VM3)**.

### 1.1. Sơ đồ mạng

```text
Internet / Người dùng (HTTPS qua tên miền hoặc HTTP nội bộ)
   │
   ▼
[cloudflared] (tùy chọn, profile: tunnel) ──► http://vm1-nginx:80 (hoặc http://nginx:80 trên VM1)
   │
   ▼
[VM1: vm1-nginx] (Nginx 1.27-alpine + React/Vite build, publish :8080 trên sim-3vm hoặc :80/:443 trên VM1)
   │
   │  Mạng Frontend-Backend: fe_be_net (sim-3vm) / LAN VM1 -> VM2:8000 (3 VM)
   ▼
[VM2: vm2-api] (FastAPI + Uvicorn, non-root appuser, DEBUG=false, UVICORN_WORKERS=1)
   │  (kèm job một lần vm2-migrate / migrate chạy `alembic upgrade head`)
   │
   │  Mạng Backend-Data: be_data_net [internal: true] (sim-3vm) / LAN VM2 -> VM3:5432,9000 (3 VM)
   ├──────────────────────────┐
   ▼ (:5432)                  ▼ (:9000)
[VM3: vm3-postgres]      [VM3: vm3-minio]
PostgreSQL 17 +          MinIO S3 (bucket attachments)
btree_gist init          Console 127.0.0.1:9001 (KHÔNG publish)
   ▲                          ▲
   └──────────┬───────────────┘
       [vm3-backup] (profile: ops trên sim-3vm / cron 02:00 trên VM3)
```

### 1.2. Bảng phân bổ dịch vụ, cổng & ma trận tường lửa

| Tầng | Dịch vụ (`sim-3vm` / `3-VM`) | Image / Build | Cổng nội bộ | Cổng mở ra ngoài | Quy tắc truy cập (`07-TECH-STACK.md §8.2`) |
|---|---|---|---|---|---|
| **VM1** | `vm1-nginx` / `nginx` | `frontend/Dockerfile` (`node:22-alpine` → `nginx:1.27-alpine`, dual-mode HTTP/TLS) | `80`, `443` | `8080:80`, `8443:443` (`sim-3vm`) / `80:80`, `443:443` (VM1) | Internet → VM1 (`80`, `443`); VM1 → VM2 (`8000`); **chặn** VM1 → VM3 |
| **VM1** | `certbot` *(profile `certbot`)* | `certbot/certbot:v3.2.0` | — | Không mở cổng inbound | Chạy một lần khi cấp/gia hạn chứng chỉ Let's Encrypt qua webroot `/.well-known/acme-challenge/` |
| **VM1** | `cloudflared` *(profile `tunnel`)* | `cloudflare/cloudflared:2025.4.0` | — | Không mở cổng inbound | Kết nối outbound tới Cloudflare Edge, chuyển tiếp vào `http://vm1-nginx:80` (hoặc `http://nginx:80` khi `TLS_ENABLED=false`) |
| **VM2** | `vm2-api` / `api` | `backend/Dockerfile` (`python:3.12-slim`, user `appuser`) | `8000` | Không publish (`sim-3vm`) / chỉ LAN `${VM2_BIND_IP}:8000` | Chỉ nhận từ **VM1**; **chặn** từ Internet |
| **VM2** | `vm2-migrate` / `migrate` | `backend/Dockerfile` (`alembic upgrade head`) | — | Không | Chạy một lần (`restart: "no"`), chỉ cần truy cập VM3:5432 |
| **VM3** | `vm3-postgres` / `postgres` | `postgres:17` + `db/init/01-init-extensions.sql` | `5432` | Không publish (`sim-3vm`) / chỉ LAN `${VM3_BIND_IP}:5432` | Chỉ nhận từ **VM2**; **chặn** từ VM1 và Internet |
| **VM3** | `vm3-minio` / `minio` | `pgsty/minio:RELEASE.2026-08-04T00-00-00Z` | `9000` (S3), `127.0.0.1:9001` (Console) | Không publish (`sim-3vm`) / chỉ LAN `${VM3_BIND_IP}:9000` | S3 `9000` chỉ nhận từ **VM2**; Console `9001` **không bao giờ publish** |
| **VM3** | `vm3-backup` *(profile `ops`)* | `db/backup/Dockerfile` (`alpine:3.21` + `pg_dump` 17 + `mc`; fallback `pgsty/mc:latest` khi chạy `BACKUP_MODE=docker`) | — | Không | Chỉ nằm trong `be_data_net` (`sim-3vm`) hoặc chạy cron trực tiếp trên VM3 |

### 1.3. Ranh giới giữa `sim-3vm` (Docker Desktop) và 3 VM thật (`rule.md` §V.1)

| Tiêu chí | Mô phỏng Docker Desktop (`deploy/sim-3vm/`) | Triển khai 3 VM thật (`deploy/vm{1,2,3}/`) |
|---|---|---|
| Mục đích | Kiểm thử nhanh trọn bộ sản phẩm, cô lập mạng 3 tầng, MinIO, backup/restore, Cloudflare Tunnel và CD ngay trên máy phát triển | **Bắt buộc khi bảo vệ cuối kỳ** theo `rule.md` mục V.1 |
| Hệ điều hành & IP | Chung 1 kernel Docker Engine; tách lớp bằng 2 bridge network (`fe_be_net`, `be_data_net` `internal: true`) | 3 HĐH khách Linux độc lập, 3 IP riêng biệt (ví dụ `10.0.0.10`, `10.0.0.20`, `10.0.0.30`) + UFW riêng từng VM |
| Tái sử dụng hạ tầng | Dùng chung 100% `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx*.conf.template`, `db/init/`, `db/backup/` | Dùng lại toàn bộ image/script từ `sim-3vm`, chỉ đổi file Compose & `.env` theo từng VM |

> **Lưu ý tuân thủ quy chế:** Kết quả chạy trên `sim-3vm` trong `docs/evidence/` chỉ chứng minh vận hành đúng trên môi trường mô phỏng Docker Desktop; trước khi bảo vệ cuối kỳ phải chạy lại bước kiểm tra mạng (`TC-INF-01…05`), bền vững sau reboot (`TC-INF-06`) và backup/restore (`TC-RST-*`) trên 3 VM thật.

---

## 2. Chạy nhanh trên Docker Desktop (`deploy/sim-3vm/`)

### 2.1. Yêu cầu môi trường

- Docker Desktop đang chạy (hỗ trợ `docker compose` v2).
- Python 3.12+ (dùng để sinh khóa bí mật ngẫu nhiên) hoặc OpenSSL.
- Cổng `8080` trên máy host chưa bị chiếm (có thể đổi bằng `VM1_HTTP_PORT`).

### 2.2. Tạo tệp `.env` và sinh khóa bí mật

Từ thư mục gốc repo (PowerShell trên Windows):

```powershell
Copy-Item deploy/sim-3vm/.env.example deploy/sim-3vm/.env
```

Sinh 3 chuỗi ngẫu nhiên mạnh để thay cho các giá trị placeholder trong `deploy/sim-3vm/.env`:

```powershell
python -c "import secrets; print('SECRET_KEY=' + secrets.token_urlsafe(48))"
python -c "import secrets; print('POSTGRES_PASSWORD=' + secrets.token_hex(24))"
python -c "import secrets; print('MINIO_ROOT_PASSWORD=' + secrets.token_hex(24))"
```

Cập nhật các trường sau trong `deploy/sim-3vm/.env` (tệp này đã được `.gitignore` loại trừ, **tuyệt đối không commit**):
- `SECRET_KEY` (tối thiểu 32 ký tự ngẫu nhiên)
- `POSTGRES_PASSWORD` (chỉ dùng ký tự URL-safe để tương thích `DATABASE_URL`)
- `MINIO_ROOT_PASSWORD` (tối thiểu 8 ký tự mạnh)
- `CORS_ORIGINS=http://localhost:8080,http://127.0.0.1:8080`
- `FRONTEND_BASE_URL=http://localhost:8080`

### 2.3. Build, chạy migration và khởi động hệ thống

```powershell
docker compose -f deploy/sim-3vm/docker-compose.yml up -d --build
```

Thứ tự khởi động tự động trong Compose:
1. `vm3-postgres` (tự chạy `db/init/01-init-extensions.sql` tạo `btree_gist`) và `vm3-minio` đạt trạng thái `healthy`.
2. `vm2-migrate` chạy `alembic upgrade head` rồi tự thoát với mã `0`.
3. `vm2-api` khởi chạy ở chế độ non-root (`appuser`), `DEBUG=false`, `MINIO_ENABLED=true`.
4. `vm1-nginx` phục vụ bản build React và reverse proxy `/api/` sang `vm2-api:8000`.

### 2.4. Kiểm tra trạng thái & truy cập

```powershell
# Kiểm tra container và trạng thái healthy
docker compose -f deploy/sim-3vm/docker-compose.yml ps

# Kiểm tra phiên bản migration hiện tại
docker compose -f deploy/sim-3vm/docker-compose.yml exec vm2-api alembic current

# Kiểm tra user non-root trong container API (UID != 0)
docker compose -f deploy/sim-3vm/docker-compose.yml exec vm2-api id

# Smoke check qua Nginx
curl.exe -i http://localhost:8080/nginx-health
curl.exe -i http://localhost:8080/api/v1/auth/providers
```

Mở trình duyệt tại **`http://localhost:8080`** để sử dụng ứng dụng.

### 2.5. Quản lý tài khoản Admin (`manage_admin.py`)

Tài khoản đăng ký qua giao diện web luôn có vai trò `user`. Để tạo hoặc nâng quyền quản trị viên, chạy tiện ích `scripts.manage_admin` bên trong container `vm2-api`:

```powershell
# Liệt kê danh sách admin hiện có
docker compose -f deploy/sim-3vm/docker-compose.yml exec vm2-api python -m scripts.manage_admin list

# Tạo mới tài khoản admin (sẽ hỏi mật khẩu tương tác)
docker compose -f deploy/sim-3vm/docker-compose.yml exec vm2-api python -m scripts.manage_admin create --email admin@example.com --username superadmin --full-name "System Admin"

# Nâng quyền một user đã tồn tại lên admin
docker compose -f deploy/sim-3vm/docker-compose.yml exec vm2-api python -m scripts.manage_admin promote --email user@example.com

# Hạ quyền admin (từ chối nếu là admin active cuối cùng)
docker compose -f deploy/sim-3vm/docker-compose.yml exec vm2-api python -m scripts.manage_admin demote --email user@example.com
```

### 2.6. Sao lưu & diễn tập khôi phục trên `sim-3vm`

```powershell
# Tạo bản sao lưu PostgreSQL (.dump) + MinIO (.tar.gz) + .sha256 vào db/backup/archives/
docker compose -f deploy/sim-3vm/docker-compose.yml --profile ops run --rm vm3-backup /scripts/backup.sh

# Xem tệp sao lưu vừa sinh (thư mục này nằm trong .gitignore)
Get-ChildItem db/backup/archives

# Diễn tập khôi phục an toàn vào DB phụ (pfw_restore_verify) và bucket phụ (attachments-restore-verify)
docker compose -f deploy/sim-3vm/docker-compose.yml --profile ops run --rm vm3-backup `
  /scripts/restore.sh /backups/<pg_dump_file>.dump /backups/<minio_archive_file>.tar.gz
```

> `restore.sh` mặc định **từ chối ghi đè** DB/bucket đang chạy trừ khi đặt rõ `ALLOW_LIVE_OVERWRITE=true`, đồng thời tự động kiểm tra `.sha256`, xác nhận extension `btree_gist`, so khớp số dòng 8 bảng lõi và số đối tượng MinIO.

---

## 3. Cấu hình HTTPS / TLS & Tên miền (`M4-14`)

Hệ thống hỗ trợ linh hoạt **hai kiến trúc HTTPS** (dùng chung một image `frontend/Dockerfile` với entrypoint tự động chuyển mẫu `frontend/nginx.conf.template` ↔ `frontend/nginx-tls.conf.template` qua biến `TLS_ENABLED`):
- **Cách A — Cloudflare Tunnel (`--profile tunnel`, `TLS_ENABLED=false`)**: không cần mở cổng router hay IP tĩnh; Cloudflare chấm dứt TLS ở biên.
- **Cách B — TLS trực tiếp trên VM1 (`TLS_ENABLED=true`)**: Nginx 1.27 chấm dứt **TLSv1.2 / TLSv1.3** (chuẩn Mozilla Intermediate), tự động chuyển hướng HTTP (`80`) → HTTPS (`443`) mã `301`, giữ nguyên `/.well-known/acme-challenge/` và `/nginx-health`, kèm `Strict-Transport-Security` (HSTS), `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` và `X-Forwarded-Proto: https`.

### 3.1. Tạo Tunnel trên Cloudflare Zero Trust (Cách A)

1. Đăng nhập **Cloudflare Zero Trust Dashboard** → **Networks** → **Tunnels** → **Create a tunnel** (chọn loại **Cloudflared**).
2. Đặt tên tunnel (ví dụ `pfw-sim-3vm`) và sao chép **Tunnel Token** (`eyJ...`).
3. Tại tab **Public Hostname** → **Add a public hostname**:
   - **Subdomain / Domain:** tên miền của bạn (ví dụ `app.yourdomain.com`).
   - **Service Type:** `HTTP`.
   - **URL:**
     - Trên `sim-3vm`: `vm1-nginx:80`
     - Trên VM1 thật (`deploy/vm1-frontend`): `nginx:80`
4. Lưu lại. Cloudflare tự cấp chứng chỉ TLS và tự động chuyển hướng HTTP → HTTPS (bật **Always Use HTTPS** trong mục SSL/TLS của domain).

### 3.2. Cập nhật `.env` và bật `--profile tunnel`

Chỉnh `deploy/sim-3vm/.env` (không dùng `*` trong `CORS_ORIGINS`):

```dotenv
CLOUDFLARE_TUNNEL_TOKEN=<dán-token-từ-cloudflare-zero-trust>
CORS_ORIGINS=https://app.yourdomain.com,http://localhost:8080
FRONTEND_BASE_URL=https://app.yourdomain.com
```

Khởi động lại stack kèm profile `tunnel` để `vm2-api` nạp `CORS_ORIGINS` mới và chạy `cloudflared`:

```powershell
docker compose -f deploy/sim-3vm/docker-compose.yml --profile tunnel up -d
docker compose -f deploy/sim-3vm/docker-compose.yml --profile tunnel logs -f cloudflared
```

### 3.3. Kiểm tra sau khi bật Tunnel

- Truy cập `http://app.yourdomain.com` → tự chuyển hướng `301/308` sang `https://app.yourdomain.com`.
- Kiểm tra chứng chỉ HTTPS hợp lệ, không có cảnh báo **mixed content** trong DevTools Console (Frontend gọi API theo đường dẫn tương đối `/api/v1`).
- Kiểm tra CORS chấp nhận `https://app.yourdomain.com` và từ chối origin lạ.

### 3.4. Quy tắc kết hợp `TLS_ENABLED` và Cloudflare Tunnel

| Kịch bản triển khai | `TLS_ENABLED` | Đích origin trong Cloudflare Tunnel | Ghi chú |
|---|---|---|---|
| **HTTP nội bộ / `sim-3vm` mặc định** | `false` | Không dùng Tunnel | Truy cập `http://localhost:8080` hoặc `http://<VM1_IP>` |
| **Cloudflare Tunnel tiêu chuẩn** | `false` | `http://nginx:80` (hoặc `http://vm1-nginx:80`) | **Khuyến nghị khi dùng Tunnel**: Cloudflare chấm dứt TLS tại biên, tránh vòng lặp redirect 301 |
| **Cloudflare Tunnel End-to-End TLS** | `true` | `https://nginx:443` (hoặc `https://vm1-nginx:443`) | Dùng Cloudflare Origin CA (hoặc bật `noTLSVerify` với chứng chỉ self-signed) |
| **HTTPS trực tiếp trên VM1 (không Tunnel)** | `true` | Không dùng Tunnel | Mở cổng `80`, `443` trên UFW; dùng Let's Encrypt, Cloudflare Origin CA, hoặc Self-Signed SAN |

### 3.5. Cấu hình Chứng chỉ HTTPS trực tiếp trên VM1 (`TLS_ENABLED=true`)

Container Nginx gắn chỉ-đọc (`:ro`) thư mục chứa cặp tệp **`fullchain.pem`** và **`privkey.pem`** vào `/etc/nginx/certs/`. Entrypoint `/docker-entrypoint.d/15-configure-tls.sh` sẽ tự kiểm tra tệp tồn tại trước khi khởi động (fail-fast nếu bật `TLS_ENABLED=true` mà thiếu chứng chỉ). Các tệp khóa riêng đã được `.gitignore` trong `deploy/vm1-frontend/certs/` và `deploy/sim-3vm/certs/` chặn hoàn toàn khỏi Git.

#### Chế độ 1 — Let's Encrypt + Certbot tự động gia hạn (VM1 có tên miền công khai)

Yêu cầu: bản ghi DNS `A`/`AAAA` của tên miền (ví dụ `app.yourdomain.com`) đã trỏ về IP công khai của VM1 và UFW/Security Group cho phép TCP `80`, `443`.

```bash
cd /opt/personal-finance-web/deploy/vm1-frontend

# 1) Khởi động Nginx ở chế độ HTTP trước để phục vụ /.well-known/acme-challenge/
#    (đảm bảo TLS_ENABLED=false trong .env)
docker compose up -d --build nginx

# 2) Chạy thử với máy chủ Staging để kiểm tra DNS & cổng 80 (tránh giới hạn rate-limit)
bash ./scripts/issue-letsencrypt-cert.sh \
  --domain app.yourdomain.com \
  --email admin@yourdomain.com \
  --staging

# 3) Cấp chứng chỉ chính thức (tự sao chép vào ./certs/{fullchain,privkey}.pem với chmod 644/600)
bash ./scripts/issue-letsencrypt-cert.sh \
  --domain app.yourdomain.com \
  --email admin@yourdomain.com

# 4) Bật TLS trong deploy/vm1-frontend/.env:
#    TLS_ENABLED=true
#    TLS_SERVER_NAME=app.yourdomain.com
#    TLS_REDIRECT_PORT=
#    TLS_DOMAIN=app.yourdomain.com
#    CERTBOT_EMAIL=admin@yourdomain.com
docker compose up -d --force-recreate nginx
```

**Cài lịch gia hạn tự động không gián đoạn (cron 03:00 hằng ngày trên VM1):**

```bash
sudo tee /etc/cron.d/pfw-certbot-renew >/dev/null <<'EOF'
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin
0 3 * * * root /opt/personal-finance-web/deploy/vm1-frontend/scripts/renew-letsencrypt-cert.sh --compose-dir /opt/personal-finance-web/deploy/vm1-frontend >> /var/log/pfw-certbot-renew.log 2>&1
EOF
sudo chmod 0644 /etc/cron.d/pfw-certbot-renew
```

> Script `renew-letsencrypt-cert.sh` tự động chạy `certbot renew --webroot`, chỉ cập nhật `./certs/` và chạy `nginx -t && nginx -s reload` khi chứng chỉ thực sự được gia hạn.

#### Chế độ 2 — Cloudflare Origin CA hoặc CA nội bộ / thương mại

1. Tạo **Origin Certificate** trên Cloudflare Dashboard (**SSL/TLS → Origin Server → Create Certificate**) hoặc nhận `fullchain.pem` + `privkey.pem` từ CA của tổ chức.
2. Lưu chứng chỉ vào VM1 và siết quyền khóa riêng:

```bash
cd /opt/personal-finance-web/deploy/vm1-frontend
# Dán chứng chỉ và khóa riêng vào ./certs/fullchain.pem và ./certs/privkey.pem
chmod 644 ./certs/fullchain.pem
chmod 600 ./certs/privkey.pem
```

3. Cập nhật `deploy/vm1-frontend/.env`: `TLS_ENABLED=true`, `TLS_SERVER_NAME=app.yourdomain.com`, rồi khởi động lại Nginx: `docker compose up -d --force-recreate nginx`.
4. Nếu đi qua Cloudflare Proxy (đám mây cam), đặt **SSL/TLS encryption mode = Full (strict)**.

> **Ghi chú OCSP Stapling:** Mẫu `frontend/nginx-tls.conf.template` mặc định **không** bật cứng `ssl_stapling on;` vì Let's Encrypt đã ngừng OCSP từ năm 2025 và chứng chỉ self-signed sẽ làm lỗi `nginx -t`. Nếu dùng CA thương mại yêu cầu OCSP stapling, có thể gắn thêm `ssl_trusted_certificate` và `ssl_stapling on; ssl_stapling_verify on;` trong bản tuỳ biến.

#### Chế độ 3 — Chứng chỉ Self-Signed có SAN (VM1 IP-only / Lab nội bộ / `sim-3vm`)

**Trên VM1 Linux (chỉ có IP LAN, ví dụ `10.0.0.10`):**

```bash
cd /opt/personal-finance-web/deploy/vm1-frontend
bash ./scripts/generate-self-signed-cert.sh \
  --ip 10.0.0.10 \
  --ip 127.0.0.1 \
  --domain localhost \
  --days 365

# Sau đó đặt trong deploy/vm1-frontend/.env:
#   TLS_ENABLED=true
#   TLS_SERVER_NAME=_
#   TLS_REDIRECT_PORT=
#   HSTS_MAX_AGE=300
docker compose up -d --force-recreate nginx
```

**Trên Windows Docker Desktop (`deploy/sim-3vm/` — kiểm thử HTTPS tại `https://localhost:8443`):**

```powershell
# Sinh chứng chỉ SAN (dùng OpenSSL cục bộ nếu có, tự fallback sang container alpine/openssl)
.\deploy\vm1-frontend\scripts\generate-self-signed-cert.ps1 `
  -OutDir deploy\sim-3vm\certs `
  -Domain localhost `
  -Ip 127.0.0.1 `
  -Days 365 -Force
```

Cập nhật `deploy/sim-3vm/.env`:

```dotenv
TLS_ENABLED=true
VM1_HTTPS_PORT=8443
TLS_REDIRECT_PORT=:8443
HSTS_MAX_AGE=300
CORS_ORIGINS=https://localhost:8443,https://127.0.0.1:8443,http://localhost:8080
FRONTEND_BASE_URL=https://localhost:8443
```

Khởi động lại stack: `docker compose -f deploy/sim-3vm/docker-compose.yml up -d --build --force-recreate vm1-nginx vm2-api`.

### 3.6. Cập nhật đồng bộ trên VM2 khi chuyển sang HTTPS

Sau khi kích hoạt HTTPS trên VM1, **bắt buộc** cập nhật `deploy/vm2-backend/.env` trên VM2 (hoặc `deploy/sim-3vm/.env`) để khớp origin HTTPS:

```dotenv
CORS_ORIGINS=https://app.yourdomain.com
FRONTEND_BASE_URL=https://app.yourdomain.com
TRUSTED_PROXIES=["127.0.0.1","::1","10.0.0.10"]
```

Khởi động lại API trên VM2: `docker compose up -d --force-recreate api`.

### 3.7. Lệnh kiểm chứng TLS, chuyển hướng & Security Headers

```bash
# 1) Kiểm tra chuyển hướng HTTP (80) -> HTTPS (443) mã 301
curl -I http://app.yourdomain.com/
# Kỳ vọng: HTTP/1.1 301 Moved Permanently + Location: https://app.yourdomain.com/

# 2) Kiểm tra health nội bộ trên cổng 80 vẫn trả 200 ok
curl -fsS http://127.0.0.1/nginx-health

# 3) Kiểm tra Security Headers + HSTS + CSP trên HTTPS (thêm -k nếu dùng self-signed)
curl -fsSI https://app.yourdomain.com/
curl -fsSI https://app.yourdomain.com/api/v1/auth/providers
# Kỳ vọng có: strict-transport-security, x-content-type-options: nosniff,
#             x-frame-options: DENY, referrer-policy: no-referrer,
#             permissions-policy, content-security-policy (và không lộ phiên bản Nginx)

# 4) Kiểm tra chỉ chấp nhận TLSv1.2 và TLSv1.3 (từ chối TLSv1.0 / TLSv1.1)
openssl s_client -connect app.yourdomain.com:443 -servername app.yourdomain.com -tls1_2 </dev/null 2>&1 | grep -E "Protocol|Cipher|Verify return code"
openssl s_client -connect app.yourdomain.com:443 -servername app.yourdomain.com -tls1_3 </dev/null 2>&1 | grep -E "Protocol|Cipher|Verify return code"
openssl s_client -connect app.yourdomain.com:443 -servername app.yourdomain.com -tls1_1 </dev/null 2>&1 | grep -iE "alert|error|no protocols"

# 5) Kiểm tra hạn sử dụng và SAN của chứng chỉ đang nạp
openssl s_client -connect app.yourdomain.com:443 -servername app.yourdomain.com </dev/null 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
```

*(Trên `sim-3vm`, thay `app.yourdomain.com:443` bằng `127.0.0.1:8443` và thêm `-k` vào `curl`.)*

### 3.8. Xử lý sự cố HTTPS thường gặp

- **Container `nginx` thoát ngay khi bật `TLS_ENABLED=true`:** Kiểm tra log `docker compose logs nginx`. Entrypoint sẽ báo thiếu hoặc không đọc được `/etc/nginx/certs/fullchain.pem` / `privkey.pem` — xác nhận đường dẫn `TLS_CERT_DIR` và quyền tệp (`chmod 644 fullchain.pem`, `chmod 600 privkey.pem`).
- **Certbot lỗi `Timeout during connect` hoặc `Unauthorized`:** Kiểm tra DNS đã trỏ đúng IP VM1, UFW/Firewall nhà cung cấp đã mở TCP `80`, và Nginx đang chạy phục vụ `/.well-known/acme-challenge/`.
- **Vòng lặp chuyển hướng (`ERR_TOO_MANY_REDIRECTS`):** Xảy ra khi dùng Cloudflare Proxy chế độ **Flexible** hoặc Cloudflare Tunnel trỏ `http://nginx:80` trong khi đặt `TLS_ENABLED=true`. Khắc phục: đặt Cloudflare SSL/TLS = **Full (strict)** hoặc đặt `TLS_ENABLED=false` khi Tunnel trỏ về cổng `80`.
- **Trình duyệt nhớ HSTS trên `localhost` khi tắt TLS:** Khi thử nghiệm `sim-3vm`, nên đặt `HSTS_MAX_AGE=300`; nếu cần xóa cache HSTS trong Chrome/Edge, vào `chrome://net-internals/#hsts` → **Delete domain security policies** → nhập `localhost`.

---

## 4. Kích hoạt CD tự động (`.github/workflows/deploy.yml`, `M4-15`)

Workflow `.github/workflows/deploy.yml` kích hoạt khi:
- `push` lên nhánh `main`,
- `push` tag phát hành `v*` (ví dụ `v1.0.0`), hoặc
- chạy tay qua **Actions → Continuous Deployment → Run workflow** (`workflow_dispatch`, chọn `deploy_target`: `auto`, `sim-3vm`, hoặc `three-vm`).

### 4.1. Cấu trúc pipeline

1. **`pre-deploy-gate`** (`ubuntu-latest`): chặn tệp `.env` và tệp khóa/chứng chỉ TLS (`*.key`, `*.pem`, `*.crt`, `*.p12`, `*.pfx`) bị theo dõi trong Git, kiểm tra cú pháp cả 4 tệp `docker-compose.yml` bằng `.env.example`, kiểm tra cú pháp script shell & mẫu Nginx TLS (`sh -n`, `bash -n`), chạy `compileall` + kiểm tra OpenAPI + `pytest -m "unit and not frontend_gap"`, và build kiểm thử frontend (`npm ci && npm run lint && npm run build`).
2. **`deploy-sim-3vm`** (`[self-hosted, pfw-docker-desktop]`): chỉ chạy khi `vars.ENABLE_SELF_HOSTED_CD == 'true'` (và `CD_DEPLOY_TARGET` rỗng hoặc `sim-3vm`) hoặc chạy tay chọn `sim-3vm`. Tự động build image, chạy `vm2-migrate`, `up -d` (thêm `--profile tunnel` nếu `vars.TUNNEL_ENABLED == 'true'`), đọc `TLS_ENABLED` từ `deploy/sim-3vm/.env` để smoke check `/nginx-health`, kiểm tra redirect `301 → https://` + HSTS + `https://127.0.0.1:${VM1_HTTPS_PORT}/api/v1/auth/providers` (khi `TLS_ENABLED=true`) hoặc HTTP `/api/v1/auth/providers` (khi `TLS_ENABLED=false`).
3. **`deploy-three-vm-ssh`** (`ubuntu-latest`): chạy khi `vars.CD_DEPLOY_TARGET == 'three-vm'` hoặc chạy tay chọn `three-vm`. Build & push image lên **GHCR** (`ghcr.io/<owner>/personal-finance-web-{backend,frontend}`), sau đó SSH lần lượt vào VM2 (`pull` → `migrate` → `up -d` → `/health`) và VM1 (`pull` → `up -d` → kiểm tra `/nginx-health` và tự động chọn kiểm tra HTTPS + redirect `301` + HSTS hoặc HTTP tùy `TLS_ENABLED`).

### 4.2. Chế độ A — CD tự động lên Docker Desktop (`sim-3vm`)

1. **Cài GitHub Actions self-hosted runner** trên máy Windows chạy Docker Desktop:
   - Vào **GitHub Repo → Settings → Actions → Runners → New self-hosted runner** (chọn **Windows / x64**).
   - Khi chạy `./config.cmd`, gắn thêm nhãn **`pfw-docker-desktop`** (ngoài nhãn mặc định `self-hosted`).
   - Chạy runner (`./run.cmd` hoặc cài Windows Service) trong khi Docker Desktop đang mở.
2. **Tạo sẵn `deploy/sim-3vm/.env`** trong thư mục checkout của runner (ví dụ `<runner_dir>\_work\personal-finance-web\personal-finance-web\deploy\sim-3vm\.env`). Job sẽ báo lỗi sớm nếu thiếu tệp này.
3. **Bật Repository Variables** (**Settings → Secrets and variables → Actions → Variables**):
   - `ENABLE_SELF_HOSTED_CD` = `true`
   - `CD_DEPLOY_TARGET` = `sim-3vm` *(tùy chọn, mặc định là `sim-3vm`)*
   - `TUNNEL_ENABLED` = `true` *(chỉ bật nếu đã cấu hình `CLOUDFLARE_TUNNEL_TOKEN` trong `.env`)*
4. **Kiểm chứng:** đẩy commit lên `main` hoặc gắn tag `git tag v1.0.0 && git push origin v1.0.0`, theo dõi job `pre-deploy-gate` và `deploy-sim-3vm` xanh trên GitHub Actions.

### 4.3. Chế độ B — Chuyển sang CD lên 3 VM / VPS thật (`three-vm`)

1. Chuẩn bị sẵn thư mục `/opt/personal-finance-web/deploy/vm1-frontend/.env` trên VM1 và `/opt/personal-finance-web/deploy/vm2-backend/.env` trên VM2.
2. Cấu hình **Repository Secrets** (**Settings → Secrets and variables → Actions → Secrets**):
   - `VM1_HOST`: IP hoặc hostname SSH của VM1
   - `VM2_HOST`: IP hoặc hostname SSH của VM2
   - `VM_SSH_USER`: tài khoản SSH có quyền chạy `docker` trên VM1/VM2
   - `VM_SSH_KEY`: khóa riêng SSH (private key tương ứng với `authorized_keys` trên VM1/VM2)
   - `VM_SSH_PORT` *(tùy chọn, mặc định `22`)*
   - `GHCR_READ_TOKEN` *(tùy chọn nếu package GHCR đặt private; mặc định dùng `GITHUB_TOKEN`)*
3. Cấu hình **Repository Variables**:
   - `CD_DEPLOY_TARGET` = `three-vm`
   - `VM1_DEPLOY_DIR` *(tùy chọn, mặc định `/opt/personal-finance-web/deploy/vm1-frontend`)*
   - `VM2_DEPLOY_DIR` *(tùy chọn, mặc định `/opt/personal-finance-web/deploy/vm2-backend`)*
   - `TUNNEL_ENABLED` = `true` hoặc `false`
   - `TLS_ENABLED` *(tùy chọn, mặc định đọc từ `deploy/vm1-frontend/.env` trên VM1; đặt `true` nếu muốn ép smoke check HTTPS)*

---

## 5. Triển khai lên 3 VM thật (`rule.md` §V)

Giả định 3 VM Linux (Ubuntu 24.04 LTS, đã cài Docker Engine + Docker Compose v2 + `ufw`) trên mạng nội bộ riêng:
- **VM1 (Frontend/Nginx):** `10.0.0.10`
- **VM2 (Backend/API):** `10.0.0.20`
- **VM3 (Data: PostgreSQL 17 + MinIO):** `10.0.0.30`
- **IP máy quản trị SSH:** `<ADMIN_CIDR>` (ví dụ `203.0.113.10/32`)

Clone repo về `/opt/personal-finance-web` trên cả 3 VM, sau đó triển khai theo đúng thứ tự **VM3 → VM2 → VM1**.

### 5.1. Bước 1 — Dựng VM3 (`deploy/vm3-data`)

```bash
cd /opt/personal-finance-web/deploy/vm3-data
cp .env.example .env
# Sửa .env: đặt VM3_BIND_IP=10.0.0.30, POSTGRES_PASSWORD, MINIO_ROOT_PASSWORD mạnh
chmod 600 .env

# Bật tường lửa UFW (chỉ cho VM2 vào 5432, 9000; chặn VM1 & Internet; không mở 9001)
sudo ADMIN_CIDR="203.0.113.10/32" VM2_IP="10.0.0.20" bash ./ufw-setup.sh

# Khởi động PostgreSQL 17 + MinIO
docker compose up -d
docker compose ps
```

**Cài lịch sao lưu tự động hằng ngày lúc 02:00 trên VM3 (`db/backup/crontab.vm3`):**

```bash
sudo mkdir -p /var/backups/pfw
sudo cp /opt/personal-finance-web/db/backup/crontab.vm3 /etc/cron.d/pfw-backup
sudo chmod 0644 /etc/cron.d/pfw-backup
sudo touch /var/log/pfw-backup.log && sudo chmod 0640 /var/log/pfw-backup.log
```

> `crontab.vm3` tự động nạp `/opt/personal-finance-web/deploy/vm3-data/.env`, tìm ID container PostgreSQL qua `docker compose -f .../vm3-data/docker-compose.yml ps -q postgres` (mặc định `vm3-data-postgres-1`), suy ra địa chỉ MinIO từ `VM3_BIND_IP` (fallback `127.0.0.1`) và dùng `BACKUP_MODE=docker` (sử dụng `mc` cục bộ hoặc image `pgsty/mc:latest`).

### 5.2. Bước 2 — Dựng VM2 (`deploy/vm2-backend`)

```bash
cd /opt/personal-finance-web/deploy/vm2-backend
cp .env.example .env
# Sửa .env:
#   VM2_BIND_IP=10.0.0.20
#   VM3_IP=10.0.0.30
#   POSTGRES_PASSWORD / MINIO_SECRET_KEY khớp VM3
#   SECRET_KEY >= 32 ký tự ngẫu nhiên
#   CORS_ORIGINS=https://app.yourdomain.com
#   FRONTEND_BASE_URL=https://app.yourdomain.com
#   TRUSTED_PROXIES=["127.0.0.1","::1","10.0.0.10"]
chmod 600 .env

# Bật tường lửa UFW (chỉ cho VM1 vào 8000; chặn Internet)
sudo ADMIN_CIDR="203.0.113.10/32" VM1_IP="10.0.0.10" bash ./ufw-setup.sh

# Build (hoặc `docker compose pull` nếu dùng GHCR), chạy migration, rồi khởi động API
docker compose build
docker compose --profile ops run --rm migrate
docker compose up -d
curl -fsS http://127.0.0.1:8000/health
```

> **Lưu ý mạng Docker + UFW trên VM2 và VM3:** Docker xuất bản cổng thông qua chuỗi `iptables` trước `UFW INPUT`. Luôn gán `VM2_BIND_IP` / `VM3_BIND_IP` đúng IP LAN riêng (tránh `0.0.0.0` nếu máy có card mạng public) và bổ sung quy tắc `DOCKER-USER` nếu cần.

### 5.3. Bước 3 — Dựng VM1 (`deploy/vm1-frontend`)

```bash
cd /opt/personal-finance-web/deploy/vm1-frontend
cp .env.example .env
# Sửa .env: đặt VM2_IP=10.0.0.20, VM2_API_PORT=8000 (và CLOUDFLARE_TUNNEL_TOKEN nếu dùng Tunnel)
chmod 600 .env

# Bật tường lửa UFW (mở 80, 443 cho Internet và 22 cho ADMIN_CIDR)
sudo ADMIN_CIDR="203.0.113.10/32" bash ./ufw-setup.sh

# Khởi động Nginx (thêm `--profile tunnel` nếu dùng Cloudflare Tunnel)
docker compose up -d --build
curl -fsS http://127.0.0.1/nginx-health

# Nếu chưa bật TLS trực tiếp (TLS_ENABLED=false):
curl -fsS http://127.0.0.1/api/v1/auth/providers

# Sau khi cấp chứng chỉ (mục 3.5) và đặt TLS_ENABLED=true trong .env:
docker compose up -d --force-recreate nginx
curl -I http://127.0.0.1/
curl -fsSkI https://127.0.0.1/api/v1/auth/providers
```

### 5.4. Kiểm tra mạng chéo & bền vững sau khởi động lại

```bash
# Trên VM1 (TC-INF-01, TC-INF-04)
nc -zv -w 3 10.0.0.30 5432   # PHẢI THẤT BẠI
nc -zv -w 3 10.0.0.30 9000   # PHẢI THẤT BẠI
nc -zv -w 3 10.0.0.30 9001   # PHẢI THẤT BẠI
nc -zv -w 3 10.0.0.20 8000   # PHẢI THÀNH CÔNG

# Trên VM2 (TC-INF-02, TC-INF-05)
nc -zv -w 3 10.0.0.30 5432   # PHẢI THÀNH CÔNG
nc -zv -w 3 10.0.0.30 9000   # PHẢI THÀNH CÔNG
nc -zv -w 3 10.0.0.30 9001   # PHẢI THẤT BẠI

# Trên VM3 (TC-INF-06): ghi dữ liệu & tải hóa đơn qua web, sau đó reboot VM3
sudo reboot
# Sau khi VM3 lên lại: kiểm tra container tự chạy (`restart: unless-stopped`),
# dữ liệu PostgreSQL và tệp hóa đơn trên MinIO còn nguyên.
```

---

## 6. Checklist bảo mật vận hành (`M4-12`)

Bản ghi kết quả kiểm tra thực tế từng hạng mục được lưu tại [`docs/evidence/security-checklist.md`](evidence/security-checklist.md), kết quả kiểm tra mạng tại [`docs/evidence/network-check.md`](evidence/network-check.md) và kết quả sao lưu/khôi phục tại [`docs/evidence/restore.md`](evidence/restore.md).

| # | Hạng mục kiểm tra | Yêu cầu đạt | Mã ca | Trạng thái |
|---|---|---|---|---|
| 1 | Quản lý bí mật & Git | Không có tệp `.env` thật, mật khẩu, token hay `.dump` trong working tree/lịch sử Git; `.gitignore` chặn `.env` và `db/backup/archives/` | `TC-INF-09` | Xem `evidence/security-checklist.md` |
| 2 | `.env.example` & quyền tệp | Có `.env.example` cho từng thành phần (`backend/`, `deploy/sim-3vm/`, `deploy/vm{1,2,3}/`) chỉ chứa placeholder giả lập; `.env` thật đặt quyền `chmod 600` trên Linux | `TC-INF-12` | Xem `evidence/security-checklist.md` |
| 3 | User non-root trong container | Container backend chạy bằng `appuser` (`UID != 0`), không chạy bằng `root` | `TC-INF-12` | Xem `evidence/security-checklist.md` |
| 4 | Tắt chế độ debug & docs công khai | `DEBUG=false` ở môi trường deploy; `/docs` và `/openapi.json` trả `404` | `TC-INF-11` | Xem `evidence/security-checklist.md` |
| 5 | Cô lập cổng mạng & MinIO Console | VM1 không kết nối được VM3 (`5432`, `9000`); Internet không vào được VM2/VM3; cổng Console MinIO `9001` bind `127.0.0.1` và không publish | `TC-INF-01…05` | Xem `evidence/network-check.md` |
| 6 | Chính sách CORS nghiêm ngặt | `CORS_ORIGINS` chỉ liệt kê origin của VM1/tên miền thật, từ chối `*` khi `allow_credentials=True`; origin lạ không nhận `Access-Control-Allow-Origin` | `TC-INF-10` | Xem `evidence/security-checklist.md` |
| 7 | Không lộ chi tiết nội bộ khi lỗi | Phản hồi `4xx`/`5xx` có security headers, không lộ stack trace, câu lệnh SQL hay đường dẫn hệ thống | `TC-INF-11` | Xem `evidence/security-checklist.md` |
| 8 | Giới hạn tải lên & phòng chống lạm dụng | Nginx giới hạn `client_max_body_size 11m` (`server_tokens off`), backend kiểm tra MIME/dung lượng và chặn path traversal khóa MinIO; `RATE_LIMIT_ENABLED=true`, `UVICORN_WORKERS=1`, cấu hình đúng `TRUSTED_PROXIES` | `TC-INF-11`, `TC-BND-ATT-*` | Xem `evidence/security-checklist.md` |
| 9 | Sao lưu, toàn vẹn & khôi phục | Bản sao lưu PG + MinIO có `.sha256`, tự dọn bản cũ theo `RETENTION_DAYS`, đã diễn tập khôi phục đối chiếu số dòng & số đối tượng | `TC-RST-0`, `TC-RST-1` | Xem `evidence/restore.md` |
| 10 | HTTPS & tên miền *(tùy chọn/điểm cộng)* | Truy cập qua HTTPS hợp lệ (Cloudflare Tunnel hoặc TLS trên VM1), chuyển hướng HTTP → HTTPS, không lỗi mixed content | `TC-INF-14` | Xem `evidence/security-checklist.md` |

### Khung ký xác nhận rà soát bảo mật (M1)

| Vai trò | Họ và tên | Kết quả rà soát | Ngày xác nhận | Chữ ký / Ghi chú |
|---|---|---|---|---|
| Người thực hiện (M4 — DevOps/QA) | Bùi Tiến Thành | Đạt trên môi trường mô phỏng `sim-3vm` (xem `docs/evidence/security-checklist.md`) | `2026-12-07` | Chờ chạy lại đối chiếu khi dựng 3 VM thật |
| Người xác nhận (M1 — Tech Lead) | Thắng | _Chờ rà soát_ | `YYYY-MM-DD` | |
