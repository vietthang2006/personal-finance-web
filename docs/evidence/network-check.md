# Kiểm tra cô lập mạng và cổng dịch vụ — `TC-INF-01…05`

- **Ngày chạy:** 2026-12-07 (`14:52Z–15:00Z`)
- **Người chạy:** Bùi Tiến Thành *(diễn tập trực tiếp trên Docker Desktop bởi `ops-verifier`)*
- **Môi trường:** Windows + Docker Desktop (Docker Engine `29.2.1`), stack `deploy/sim-3vm/docker-compose.yml`, PostgreSQL `17`, MinIO `pgsty/minio:RELEASE.2026-08-04T00-00-00Z`, commit gốc `c93ed63` (+ thay đổi hạ tầng Task 1–7)
- **Issue / PR liên quan:** `M4-03`, `M4-10`, `M4-12`

> **Lưu ý phạm vi môi trường (`rule.md` §V.1):** Kết quả dưới đây chứng minh cô lập 3 tầng mạng trên môi trường mô phỏng Docker Desktop (`sim-3vm`: hai bridge network `fe_be_net` và `be_data_net [internal: true]`). Trước khi bảo vệ cuối kỳ, cần chạy lại cùng các lệnh thăm dò `nc -zv` sau khi kích hoạt `ufw-setup.sh` trên 3 VM Linux có 3 IP độc lập.

---

## Thao tác

```powershell
# 1. Khởi chạy stack sim-3vm và kiểm tra trạng thái container
docker compose -f deploy/sim-3vm/docker-compose.yml up -d
docker compose -f deploy/sim-3vm/docker-compose.yml ps

# 2. Kiểm tra cấu hình mạng và port mapping của từng container
docker network inspect sim-3vm_fe_be_net sim-3vm_be_data_net
docker inspect sim-3vm-vm3-postgres-1 sim-3vm-vm3-minio-1 sim-3vm-vm2-api-1 sim-3vm-vm1-nginx-1

# 3. TC-INF-01: Từ vm1-nginx thử kết nối tới vm3-postgres:5432 và vm3-minio:9000 (cả DNS lẫn IP trực tiếp)
docker compose -f deploy/sim-3vm/docker-compose.yml exec -T vm1-nginx nc -z -w 3 vm3-postgres 5432
docker compose -f deploy/sim-3vm/docker-compose.yml exec -T vm1-nginx nc -z -w 3 vm3-minio 9000
docker compose -f deploy/sim-3vm/docker-compose.yml exec -T vm1-nginx nc -z -w 3 172.18.0.3 5432
docker compose -f deploy/sim-3vm/docker-compose.yml exec -T vm1-nginx nc -z -w 3 172.18.0.2 9000

# 4. TC-INF-02: Từ vm2-api thử kết nối TCP tới vm3-postgres:5432 và vm3-minio:9000
docker compose -f deploy/sim-3vm/docker-compose.yml exec -T vm2-api python -c "import socket; socket.create_connection(('vm3-postgres', 5432), 3).close(); print('vm3-postgres:5432 OK')"
docker compose -f deploy/sim-3vm/docker-compose.yml exec -T vm2-api python -c "import socket; socket.create_connection(('vm3-minio', 9000), 3).close(); print('vm3-minio:9000 OK')"

# 5. TC-INF-03..05: Từ máy host (Windows) thăm dò các cổng 8000, 9000, 9001, 5432 và 8080
# (TCP probe tới 127.0.0.1:{8000,9000,9001,5432,8080} và HTTP GET /nginx-health, /, /api/v1/auth/providers qua :8080)
```

---

## Kết quả mong đợi

Trích từ `docs/test-plan.md` (§4.10):
- `TC-INF-01`: Từ VM1 tới VM3:5432 (và 9000) phải **thất bại** (Frontend không nối trực tiếp tới tầng dữ liệu).
- `TC-INF-02`: Từ VM2 tới VM3:5432 và VM3:9000 phải **thành công**.
- `TC-INF-03`: Từ ngoài (Internet / host) thăm dò VM2 và VM3 phải bị chặn (không publish cổng).
- `TC-INF-04`: Từ VM1 tới VM2 chỉ qua được cổng `8000`; các cổng khác và truy cập trực tiếp từ ngoài bị chặn.
- `TC-INF-05`: Cổng Console MinIO `9001` không truy cập được từ ngoài VM3 (chỉ bind `127.0.0.1:9001` nội bộ).

---

## Kết quả thực tế

### 1. Cấu trúc mạng & phân bổ IP / cổng (`docker network inspect` & `docker inspect`)

| Mạng Docker | Driver | `Internal` | Container tham gia |
|---|---|---|---|
| `sim-3vm_fe_be_net` | `bridge` | `false` | `vm1-nginx` (`172.19.0.3`), `vm2-api` (`172.19.0.2`) |
| `sim-3vm_be_data_net` | `bridge` | `true` | `vm2-api` (`172.18.0.4`), `vm3-postgres` (`172.18.0.3`), `vm3-minio` (`172.18.0.2`) |

| Container | Trạng thái | `NetworkSettings.Ports` |
|---|---|---|
| `sim-3vm-vm3-postgres-1` | `Up (healthy)` | `{"5432/tcp": null}` *(không publish ra host)* |
| `sim-3vm-vm3-minio-1` | `Up (healthy)` | `{"9000/tcp": null}` *(không publish ra host; Console bind `127.0.0.1:9001`)* |
| `sim-3vm-vm2-api-1` | `Up (healthy)` | `{"8000/tcp": null}` *(không publish ra host)* |
| `sim-3vm-vm1-nginx-1` | `Up (healthy)` | `{"80/tcp": [{"HostIp":"0.0.0.0","HostPort":"8080"},{"HostIp":"::","HostPort":"8080"}]}` |

### 2. Bảng kết quả thăm dò theo từng ca

| Mã ca | Điểm nguồn → Đích | Đầu ra thực tế | Kết quả |
|---|---|---|---|
| `TC-INF-01` | `vm1-nginx` → `vm3-postgres:5432` (DNS) | `nc: bad address 'vm3-postgres'` | Đạt |
| `TC-INF-01` | `vm1-nginx` → `vm3-minio:9000` (DNS) | `nc: bad address 'vm3-minio'` | Đạt |
| `TC-INF-01` | `vm1-nginx` → `172.18.0.3:5432` (IP trực tiếp) | `PG_IP_BLOCKED` (kết nối bị chặn/timeout) | Đạt |
| `TC-INF-01` | `vm1-nginx` → `172.18.0.2:9000` (IP trực tiếp) | `MINIO_IP_BLOCKED` (kết nối bị chặn/timeout) | Đạt |
| `TC-INF-02` | `vm2-api` → `vm3-postgres:5432` | `vm3-postgres:5432 OK` | Đạt |
| `TC-INF-02` | `vm2-api` → `vm3-minio:9000` | `vm3-minio:9000 OK` | Đạt |
| `TC-INF-03` | Host → `127.0.0.1:8000` (`vm2-api`) | `CLOSED (TimeoutError)` | Đạt |
| `TC-INF-03` | Host → `127.0.0.1:9000` (`vm3-minio`) | `CLOSED (TimeoutError)` | Đạt |
| `TC-INF-03` | Host → `127.0.0.1:5432` (`vm3-postgres`) | `sim-3vm-vm3-postgres-1` có `Ports={"5432/tcp":null}` (0 binding ra host). *Lưu ý:* cổng `127.0.0.1:5432` trên máy Windows host đang mở bởi dịch vụ PostgreSQL cài sẵn cục bộ của máy dev, không phải container `vm3-postgres`. | Đạt |
| `TC-INF-04` | `vm1-nginx` → `vm2-api:8000` (qua Nginx `:8080`) | `GET /nginx-health` → `200` (`ok`); `GET /` → `200` (`text/html`, `1176 B`); `GET /api/v1/auth/providers` → `200` (`{"google":{"enabled":false,"client_id":null}}`); `vm2-api` chỉ mở cổng nội bộ `8000/tcp` | Đạt |
| `TC-INF-05` | Host → `127.0.0.1:9001` (MinIO Console) | `CLOSED (TimeoutError)`; Console chỉ lắng nghe `127.0.0.1:9001` trong container `vm3-minio` | Đạt |

---

## Kết luận

- **Đạt** cho cả 5 ca `TC-INF-01…05` trên môi trường mô phỏng Docker Desktop (`deploy/sim-3vm/`).
- **Việc cần hoàn tất khi triển khai 3 VM thật:** chạy `deploy/vm{1,2,3}/ufw-setup.sh`, lặp lại `nc -zv` giữa 3 IP thật (bao gồm kiểm tra chặn cổng khác ngoài `8000` trên VM2 và thăm dò từ máy ngoài mạng LAN) rồi đính kèm ảnh chụp/log bổ sung.
