# FINP — Hướng dẫn thiết lập tài khoản Demo & Import sao kê (Thủ công)

> **Điểm dừng bắt buộc (Stage 1 Checkpoint):**  
> Vui lòng tự thực hiện các bước bên dưới để tạo tài khoản demo dùng riêng và nhập sao kê mẫu. Hệ thống **không** tự động đăng ký tài khoản hoặc ghi dữ liệu vào backend.

---

## Bước 1 — Đăng ký tài khoản Demo

Mở trang **`/register`** của FINP đang chạy và điền:

| Trường | Giá trị gợi ý |
|---|---|
| Họ tên (`full_name`) | `FINP Showcase` |
| Tên đăng nhập (`username`) | `finp_showcase` |
| Email (`email`) | `finp.showcase.e1bd@example.com` *(hoặc email bạn kiểm soát nếu hệ thống yêu cầu xác thực email)* |
| Mật khẩu (`password`) | `3E7Am&9x&sGbGQ%3` *(đã sinh ngẫu nhiên bảo mật, đạt đủ quy tắc độ mạnh)* |
| Xác nhận mật khẩu | Nhập lại đúng mật khẩu trên |

> Chi tiết lưu tại file local (đã được `.gitignore`): `artifacts/demo-setup/DEMO_ACCOUNT_SETUP.local.md`.  
> Nếu username/email đã tồn tại, hãy thêm hậu tố số (ví dụ `finp_showcase_01`) và cập nhật lại trong file local.

---

## Bước 2 — Tạo ví ngân hàng Demo

Mở **`/accounts`** → **Thêm ví / Tài khoản** và tạo ví chính:

- **Tên ví:** `FINP Demo — Thanh toán`
- **Loại ví:** `Ngân hàng` (`bank`)
- **Tiền tệ:** `VND`
- **Số dư ban đầu:** `15000000` (15.000.000 ₫)

*(Tùy chọn để video sinh động hơn)*: Bạn có thể tạo thêm 1 ví **Tiết kiệm** (`Quỹ dự phòng Demo`, `VND`, `35000000`) và 1 ví **Thẻ tín dụng** (`Thẻ tín dụng Demo`, hạn mức `30000000`, ngày sao kê `15`, ngày đến hạn `5`).

---

## Bước 3 — Chuẩn bị danh mục (Category Mapping)

File sao kê `finp_demo_statement.csv` giữ đúng 5 cột backend chuẩn (`transaction_date,kind,amount,merchant,description`).  
Để phân loại giao dịch đẹp mắt trên biểu đồ **Cơ cấu chi tiêu** & **Sơ đồ dòng tiền (Sankey)**, bạn hãy mở file hướng dẫn:

`artifacts/demo-setup/DEMO_CATEGORY_MAPPING.csv`

Các nhóm danh mục gợi ý:
- **Thu nhập:** `Lương`, `Thu nhập phụ`, `Thưởng`, `Lãi & Hoàn tiền`
- **Chi tiêu:** `Nhà ở`, `Ăn uống`, `Cá nhân & Gia đình`, `Tiện ích & Đăng ký`, `Mua sắm`, `Sức khỏe`, `Di chuyển`, `Giáo dục`, `Giải trí`

*(Nếu FINP chưa có sẵn danh mục nào trong danh sách trên, bạn có thể tạo nhanh trong mục Danh mục của trang `/transactions` hoặc chọn danh mục tương đương sẵn có.)*

---

## Bước 4 — Upload & Import sao kê mẫu

1. Mở trang **`/imports`**.
2. Chọn mẫu **Mẫu chuẩn hệ thống (CSV / XLSX)**.
3. Chọn ví đích: **`FINP Demo — Thanh toán`**.
4. Chọn file: **`artifacts/demo-setup/finp_demo_statement.csv`**.
5. Nhấn tải lên để tạo bản xem trước (**Preview**).
6. Kiểm tra nhanh các chỉ số khớp với `DEMO_DATA_SUMMARY.md`:
   - Tổng giao dịch: **84**
   - Dòng lỗi: **0**
   - Dòng trùng lặp: **0**
   - Tổng thu nhập: **132.790.000 ₫**
   - Tổng chi tiêu: **58.743.000 ₫**
   - Dòng tiền ròng: **74.047.000 ₫**
7. Gán danh mục cho các giao dịch theo `DEMO_CATEGORY_MAPPING.csv` (hoặc gán nhanh theo nhóm chính).
8. Nhấn **Xác nhận ghi sổ (Confirm)** để hoàn tất import.

---

## Bước 5 — (Tùy chọn) Tạo Ngân sách & Mục tiêu mẫu

Để các cảnh **Ngân sách** và **Mục tiêu** trong video showcase đẹp nhất, bạn có thể tạo thêm:
- **1 Ngân sách tháng 12/2026** (`/budgets`): hạn mức tổng ~`20.000.000 ₫` (ví dụ `Nhà ở: 7.500.000`, `Ăn uống: 3.000.000`, `Tiện ích: 2.000.000`).
- **2 Mục tiêu tiết kiệm** (`/goals`): `Quỹ dự phòng 6 tháng` (`60.000.000 ₫`) và `Du lịch Nhật Bản` (`45.000.000 ₫`).

---

## Bước 6 — Xác nhận để tiếp tục quay Video (Stage 2)

Sau khi đã hoàn tất đăng ký & import sao kê trên tài khoản demo, hãy trả lời đúng cụm từ sau trong cuộc trò chuyện này:

```text
DEMO_READY
```

Ngay khi nhận được `DEMO_READY`, hệ thống sẽ chạy Stage 2 ở chế độ **chỉ đọc (strict read-only)** để xác thực, quay video walkthrough 1080p có con trỏ & chú thích mượt mà, và tích hợp vào Landing Page.
