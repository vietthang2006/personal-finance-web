# Diễn tập sao lưu, khôi phục & bền vững sau khởi động lại — `TC-RST-0`, `TC-RST-1`, `TC-INF-06`

- **Ngày chạy:** 2026-12-07 (`14:55Z–15:00Z`)
- **Người chạy:** Bùi Tiến Thành *(diễn tập trực tiếp trên Docker Desktop bởi `ops-verifier`)*
- **Môi trường:** Windows + Docker Desktop (Docker Engine `29.2.1`), stack `deploy/sim-3vm/docker-compose.yml`, PostgreSQL `17`, MinIO `pgsty/minio:RELEASE.2026-08-04T00-00-00Z`, backup image `db/backup/Dockerfile` (`alpine:3.21` + `postgresql17-client` + `minio-client`), commit gốc `c93ed63` (+ thay đổi Task 1–7)
- **Issue / PR liên quan:** `M2-17`, `M4-10`, `M4-11`

> **Lưu ý phạm vi môi trường (`rule.md` §V.1 & §III.6):** Cuộc diễn tập này xác minh toàn bộ luồng E2E ghi dữ liệu + tải hóa đơn lên MinIO, khởi động lại tầng dữ liệu (`TC-INF-06`), chạy `backup.sh` (`TC-RST-0`) và khôi phục kiểm chứng bằng `restore.sh` (`TC-RST-1`) trên `sim-3vm`. Khi triển khai lên 3 VM thật với bộ dữ liệu lớn, cần cài thêm `/etc/cron.d/pfw-backup` từ `db/backup/crontab.vm3`, kiểm tra reboot thật của VM3 và đối chiếu thêm truy vấn báo cáo `Q02` trước/sau khôi phục.

---

## Thao tác

```powershell
# 1. Ghi dữ liệu mẫu qua API công khai (http://localhost:8080/api/v1):
#    - Đăng ký user `opsverify_38b865b0`
#    - Tạo 1 ví tiền mặt VND
#    - Tạo 1 giao dịch chi 150000.00 VND
#    - Tải lên 2 hóa đơn hợp lệ: `receipt_test.png` (69 B) và `invoice_test.pdf` (142 B)
#    - Tải ngược cả 2 tệp qua API và đối chiếu mã băm SHA-256 từng byte

# 2. TC-INF-06: Khởi động lại container tầng dữ liệu và kiểm tra dữ liệu + tệp MinIO còn nguyên
docker compose -f deploy/sim-3vm/docker-compose.yml restart vm3-postgres vm3-minio
# Chờ vm3-postgres & vm3-minio đạt (healthy), sau đó gọi lại GET /api/v1/transactions/{tx_id}
# và tải lại cả 2 tệp hóa đơn qua API để đối chiếu SHA-256.

# 3. TC-RST-0: Chạy sao lưu PostgreSQL 17 + MinIO bucket `attachments`
docker compose -f deploy/sim-3vm/docker-compose.yml --profile ops run --rm vm3-backup /scripts/backup.sh

# 4. TC-RST-1: Diễn tập khôi phục an toàn vào DB phụ `pfw_restore_verify` và bucket phụ `attachments-restore-verify`
docker compose -f deploy/sim-3vm/docker-compose.yml --profile ops run --rm vm3-backup `
  /scripts/restore.sh /backups/pg_personal_finance_db_20261207_145921.dump /backups/minio_attachments_20261207_145921.tar.gz
```

---

## Kết quả mong đợi

Trích từ `docs/test-plan.md` (§4.9 và §4.10):
- `TC-INF-06`: Sau khi khởi động lại tầng dữ liệu (VM3), dữ liệu trong PostgreSQL và tệp hóa đơn trên MinIO còn nguyên vẹn.
- `TC-RST-0`: `backup.sh` tạo đủ tệp dump PostgreSQL định dạng custom (`-Fc`) và bản sao lưu bucket MinIO kèm mã băm SHA-256; cấu hình cron trên VM3 sẵn sàng chạy đúng lịch.
- `TC-RST-1`: `restore.sh` khôi phục sạch sang DB/bucket khác, kiểm tra toàn vẹn checksum, có extension `btree_gist`, số dòng từng bảng nghiệp vụ khớp 100%, và số đối tượng MinIO khớp.

---

## Kết quả thực tế

### 1. Ghi dữ liệu E2E & bền vững sau khởi động lại (`TC-INF-06`)

- **Trước khi restart:**
  - `POST /api/v1/auth/register` (`opsverify_38b865b0`) → `201`
  - `POST /api/v1/accounts` (ví tiền mặt `VND`) → `201`
  - `POST /api/v1/transactions` (chi `150000.00` VND) → `201`
  - Upload hóa đơn: `receipt_test.png` (`69 B`, `201`), `invoice_test.pdf` (`142 B`, `201`)
  - Download kiểm tra trước restart: PNG `200` (`69 B`, `sha256_match=True`), PDF `200` (`142 B`, `sha256_match=True`)
  - Đối tượng trong MinIO bucket `attachments`: `COUNT: 2` (`u/b6359370-.../6a79dfea-.../3ee5c9..._receipt_test.png` 69 B; `.../f238ff..._invoice_test.pdf` 142 B)
- **Sau `docker compose restart vm3-postgres vm3-minio` (cả hai trở lại `healthy`):**
  - `GET /api/v1/transactions/{tx_id}` → `200`, `amount=150000.00`
  - Download `receipt_test.png` → `200`, `bytes=69`, `sha256_match=True`
  - Download `invoice_test.pdf` → `200`, `bytes=142`, `sha256_match=True`

### 2. Kết quả sao lưu (`TC-RST-0`)

- **Thời điểm chạy (UTC):** `2026-12-07T14:59:21Z`
- **Thư mục lưu (đã chặn commit bởi `.gitignore:32` `db/backup/archives/`):**

| Tệp sao lưu | Dung lượng | Số đối tượng | Mã băm SHA-256 |
|---|---|---|---|
| `db/backup/archives/pg_personal_finance_db_20261207_145921.dump` | `110,355 B` | — | `0b2b6bcce87a35081864bb1a4db346ad0925b5d3dac19a3187b03e552e7dd61f` |
| `db/backup/archives/minio_attachments_20261207_145921.tar.gz` | `561 B` | `2` | `2064bc8e01354a3a6a8941b23bbfd85ea912906967cb77c27ce2a0dfb34fdd3e` |

- Cả hai tệp `.sha256` tương ứng đều được sinh tự động.
- Mẫu lịch chạy tự động 02:00 hằng ngày cho VM3 đã sẵn sàng tại `db/backup/crontab.vm3` (tự nhận diện container PostgreSQL của `deploy/vm3-data` và `VM3_BIND_IP`).

### 3. Kết quả khôi phục & đối chiếu (`TC-RST-1`)

- **Thời điểm chạy (UTC):** `2026-12-07T14:59:42Z–14:59:44Z` (~2 giây)
- **Xác minh SHA-256:** cả `pg_personal_finance_db_20261207_145921.dump.sha256` và `minio_attachments_20261207_145921.tar.gz.sha256` đều trả **`OK`**.
- **DB đích:** `pfw_restore_verify` (cô lập, không ghi đè DB chính `personal_finance_db`)
- **Extension `btree_gist`:** `INSTALLED (v1.7)`
- **MinIO bucket đích:** `attachments-restore-verify` — số đối tượng khôi phục: **`2`**, bucket nguồn `attachments`: **`2`** (`MATCH`)

| Bảng lõi | Nguồn (`personal_finance_db`) | Đích (`pfw_restore_verify`) | Đối chiếu |
|---|---:|---:|---|
| `users` | 1 | 1 | `MATCH` |
| `accounts` | 1 | 1 | `MATCH` |
| `transactions` | 1 | 1 | `MATCH` |
| `transfers` | 0 | 0 | `MATCH` |
| `budgets` | 0 | 0 | `MATCH` |
| `savings_goals` | 0 | 0 | `MATCH` |
| `transaction_attachments` | 2 | 2 | `MATCH` |
| `audit_logs` | 3 | 3 | `MATCH` |

- Trạng thái thoát của `restore.sh`: `0` (`Restore verification completed cleanly.`).

---

## Kết luận

- **Đạt** trên môi trường `sim-3vm` cho `TC-INF-06`, `TC-RST-0`, và `TC-RST-1` (8/8 bảng lõi khớp 100%, `btree_gist v1.7` đầy đủ, 2/2 tệp MinIO khớp SHA-256).
- **Bước bổ sung trước bảo vệ 3 VM:** cài `/etc/cron.d/pfw-backup` trên VM3 thật để ghi nhận log chạy cron 02:00, reboot máy ảo VM3 và chạy lại `restore.sh` trên bộ dữ liệu lớn kèm đối chiếu `v_account_balance_check.diff = 0` và truy vấn `Q02`.
