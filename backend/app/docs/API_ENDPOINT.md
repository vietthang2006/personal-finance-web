# TÀI LIỆU YÊU CẦU KỸ THUẬT API ENDPOINTS (API_ENDPOINT.MD)

Tài liệu này tổng hợp chi tiết các đặc tả kỹ thuật, giao thức kết nối, định dạng dữ liệu, ràng buộc và luồng nghiệp vụ của hệ thống **Personal Finance API**. 

Tài liệu được phân loại theo cấu trúc mô-đun hóa để phục vụ việc mở rộng và tích hợp các module nghiệp vụ trong tương lai.

---

## MỤC LỤC TỔNG QUAN HỆ THỐNG

- [A. THÔNG TIN MÔI TRƯỜNG & TÀI LIỆU TRỰC QUAN (SWAGGER UI)](#a-thông-tin-môi-trường--tài-liệu-trực-quan-swagger-ui)
- [B. CẤU TRÚC DANH MỤC CÁC MODULE HỆ THỐNG](#b-cấu-trúc-danh-mục-các-module-hệ-thống)
- [1. MODULE AUTHENTICATION & USER IDENTITY (DANH MỤC SỐ 1)](#1-module-authentication--user-identity-danh-mục-số-1)
  - [1.1. Đăng ký tài khoản (User Registration)](#11-đăng-ký-tài-khoản-user-registration)
  - [1.2. Đăng nhập hệ thống (User Login)](#12-đăng-nhập-hệ-thống-user-login)
  - [1.3. Làm mới Access Token (Token Refresh & Rotation)](#13-làm-mới-access-token-token-refresh--rotation)
  - [1.4. Đăng xuất (User Logout & Session Revocation)](#14-đăng-xuất-user-logout--session-revocation)
  - [1.5. Quên mật khẩu & Đặt lại mật khẩu (Forgot & Reset Password)](#15-quên-mật-khẩu--đặt-lại-mật-khẩu-forgot--reset-password)
  - [1.6. Đổi mật khẩu chủ động (Change Password)](#16-đổi-mật-khẩu-chủ-động-change-password)
  - [1.7. Đăng nhập nhanh bằng Google OAuth2 (Google Identity Services)](#17-đăng-nhập-nhanh-bằng-google-oauth2-google-identity-services)
  - [1.8. Tổng hợp các tính năng bảo mật (Security Features & Best Practices)](#18-tổng-hợp-các-tính-năng-bảo-mật-security-features--best-practices)
- [2. MODULE D: GIAO DỊCH, DANH MỤC, CHUYỂN TIỀN & ĐÍNH KÈM (DANH MỤC SỐ 4)](#2-module-d-giao-dịch-danh-mục-chuyển-tiền--đính-kèm-danh-mục-số-4)
  - [2.1. Quản lý Danh mục & Danh mục con (Categories & Subcategories)](#21-quản-lý-danh-mục--danh-mục-con-categories--subcategories)
  - [2.2. Quản lý Giao dịch Thu / Chi (Transactions)](#22-quản-lý-giao-dịch-thu--chi-transactions)
  - [2.3. Chuyển tiền giữa các tài khoản (Transfers)](#23-chuyển-tiền-giữa-các-tài-khoản-transfers)
  - [2.4. Quản lý Nhãn phân loại (Tags)](#24-quản-lý-nhãn-phân-loại-tags)
  - [2.5. Tệp đính kèm hóa đơn (Transaction Attachments)](#25-tệp-đính-kèm-hóa-đơn-transaction-attachments)
- [3. MODULE E: IMPORT SAO KÊ 2 PHA (DANH MỤC SỐ 5)](#3-module-e-import-sao-kê-2-pha-danh-mục-số-5)
  - [3.1. Tải file sao kê để xem trước (Preview / Staging)](#31-tải-file-sao-kê-để-xem-trước-preview--staging)
  - [3.2. Danh sách & Chi tiết lô Import](#32-danh-sách--chi-tiết-lô-import)
  - [3.3. Xác nhận ghi sổ giao dịch (Confirm / Finalize)](#33-xác-nhận-ghi-sổ-giao-dịch-confirm--finalize)
  - [3.4. Hủy lô nháp (Cancel Batch)](#34-hủy-lô-nháp-cancel-batch)
- [4. MODULE F: NGÂN SÁCH & CẢNH BÁO CHI TIÊU (DANH MỤC SỐ 6)](#4-module-f-ngân-sách--cảnh-báo-chi-tiêu-danh-mục-số-6)
  - [4.1. Quản lý Kỳ ngân sách (Budgets)](#41-quản-lý-kỳ-ngân-sách-budgets)
  - [4.2. Phân bổ Hạn mức Danh mục (Budget Categories)](#42-phân-bổ-hạn-mức-danh-mục-budget-categories)
  - [4.3. Tính toán Tiến độ Chi tiêu Thực tế (Budget Progress)](#43-tính-toán-tiến-độ-chi-tiêu-thực-tế-budget-progress)
  - [4.4. Cảnh báo Ngưỡng & DB Idempotency (Alert Events)](#44-cảnh-báo-ngưỡng--db-idempotency-alert-events)
- [5. MODULE H: MỤC TIÊU TIẾT KIỆM (SAVINGS GOALS & CONTRIBUTIONS)](#5-module-h-mục-tiêu-tiết-kiệm-savings-goals--contributions)
  - [5.1. Tạo mục tiêu tiết kiệm mới (Create Goal)](#51-tạo-mục-tiêu-tiết-kiệm-mới-create-goal)
  - [5.2. Danh sách mục tiêu tiết kiệm (List Goals)](#52-danh-sách-mục-tiêu-tiết-kiệm-list-goals)
  - [5.3. Chi tiết mục tiêu & Lịch sử đóng góp (Get Goal Detail)](#53-chi-tiết-mục-tiêu--lịch-sử-đóng-góp-get-goal-detail)
  - [5.4. Cập nhật mục tiêu tiết kiệm (Update Goal)](#54-cập-nhật-mục-tiêu-tiết-kiệm-update-goal)
  - [5.5. Hủy mục tiêu tiết kiệm (Cancel Goal)](#55-hủy-mục-tiêu-tiết-kiệm-cancel-goal)
  - [5.6. Góp tiền vào mục tiêu tiết kiệm (Contribute — Core Workflow W11)](#56-góp-tiền-vào-mục-tiêu-tiết-kiệm-contribute--core-workflow-w11)
  - [5.7. Quy tắc Khóa giao dịch nguồn trích quỹ (Source Locking Rules)](#57-quy-tắc-khóa-giao-dịch-nguồn-trích-quỹ-source-locking-rules)
  - [5.8. Xử lý tranh chấp đa luồng & Tính Idempotent (Concurrency & Idempotency)](#58-xử-lý-tranh-chấp-đa-luồng--tính-idempotent-concurrency--idempotency)
- [6. MODULE QUẢN TRỊ HỆ THỐNG (ADMINISTRATION & RBAC)](#6-module-quản-trị-hệ-thống-administration--rbac)
  - [6.1. Cơ chế phân quyền & Bootstrap Admin](#61-cơ-chế-phân-quyền--bootstrap-admin)
  - [6.2. Tổng quan hệ thống (Admin Overview)](#62-tổng-quan-hệ-thống-admin-overview)
  - [6.3. Quản lý Người dùng & Phiên đăng nhập (User & Session Management)](#63-quản-lý-người-dùng--phiên-đăng-nhập-user--session-management)
  - [6.4. Quản lý Danh mục mặc định hệ thống (System Categories)](#64-quản-lý-danh-mục-mặc-định-hệ-thống-system-categories)
  - [6.5. Tra cứu Nhật ký kiểm toán (Audit Logs)](#65-tra-cứu-nhật-ký-kiểm-toán-audit-logs)

---

## A. THÔNG TIN MÔI TRƯỜNG & TÀI LIỆU TRỰC QUAN (SWAGGER UI)

Hệ thống được phát triển trên nền tảng **FastAPI**, tự động cung cấp bộ tài liệu tương tác chuẩn OpenAPI:

| Thành phần | Đường dẫn (URL / Path) | Ghi chú |
| :--- | :--- | :--- |
| **Server Host mặc định** | `http://localhost:8000` | Cổng phát triển tiêu chuẩn |
| **API Version Prefix** | `/api/v1` | Tiền tố cho toàn bộ API phiên bản 1 |
| **Base API URL** | `http://localhost:8000/api/v1` | URL gốc cho các endpoint nghiệp vụ |
| **Swagger UI Documentation** | `http://localhost:8000/docs` | Giao diện kiểm thử trực quan tương tác (Interactive API Docs) |
| **ReDoc Documentation** | `http://localhost:8000/redoc` | Tài liệu tĩnh theo cấu trúc phân cấp chuẩn kỹ thuật |
| **OpenAPI Schema (JSON)** | `http://localhost:8000/openapi.json` | Đặc tả schema chuẩn OpenAPI 3.1.0 |
| **Health Check Endpoint** | `http://localhost:8000/health` | Kiểm tra tình trạng hoạt động của service |

### Quy ước chung về truyền tải dữ liệu
- **Content-Type**: Toàn bộ request/response body sử dụng định dạng JSON `application/json; charset=utf-8`.
- **Cơ chế xác thực (Authentication)**: Các endpoint yêu cầu quyền đăng nhập sử dụng chuẩn HTTP Bearer Token qua header:
  ```http
  Authorization: Bearer <access_token>
  ```
- **Quy chuẩn mã hóa thời gian**: Chuỗi thời gian chuẩn ISO 8601 kèm múi giờ UTC (ví dụ: `2026-10-18T10:30:00Z`).

---

## B. CẤU TRÚC DANH MỤC CÁC MODULE HỆ THỐNG

Hệ thống được tổ chức thành các mô-đun độc lập, định hướng tích hợp dài hạn:
- **1. Module Authentication & User Identity**: Xác thực, phân quyền, cấp phát và thu hồi phiên JWT.
- **2. Module D: Giao dịch, Danh mục, Chuyển tiền & Đính kèm**: Quản lý thu/chi thực tế, cây danh mục, chuyển tiền đa tài khoản và hóa đơn.
- **3. Module E: Import sao kê 2 pha**: Tải file sao kê tạm (Staging), đối soát số dư và ghi sổ chính thức.
- **4. Module F: Ngân sách & Cảnh báo chi tiêu**: Quản lý hạn mức chi tiêu định kỳ, cảnh báo đa ngưỡng và bảo vệ chống trùng lặp.
- **5. Module H: Mục tiêu tiết kiệm (Savings Goals & Contributions)**: Quản lý kế hoạch tích lũy tài chính, theo dõi tiến độ F7, và thực hiện luồng cốt lõi W11 trích quỹ nguyên tử đa bảng.
- **6. Module Quản trị hệ thống (Administration & RBAC)**: Tổng quan hệ thống, quản trị tài khoản/vai trò/phiên đăng nhập, quản lý danh mục mặc định hệ thống và tra cứu nhật ký kiểm toán.
---

# 1. MODULE AUTHENTICATION & USER IDENTITY (DANH MỤC SỐ 1)

Module Authentication đảm nhiệm việc quản lý định danh người dùng, kiểm soát truy cập, chống tấn công tự động (Rate Limiting & Brute Force Lockout), gửi email khôi phục mật khẩu qua SMTP và bảo vệ vòng đời phiên qua cơ chế **Session-Bound Dual Token (Access Token gắn `sid` + Refresh Token Rotation kèm Reuse Detection)**.

---

### 1.1. ĐĂNG KÝ TÀI KHOẢN (USER REGISTRATION)

Đăng ký tài khoản người dùng mới vào hệ thống, thiết lập vai trò cơ bản (`user`) và tự động khởi tạo phiên đăng nhập đầu tiên.

- **API Endpoint**: `POST /api/v1/auth/register`
- **Full URL**: `http://localhost:8000/api/v1/auth/register`
- **Authentication**: `None (Public)`
- **Rate Limit**: Tối đa `5 requests / 15 phút / IP` (vượt ngưỡng trả `429 Too Many Requests` kèm header `Retry-After`).
- **HTTP Method**: `POST`

#### Request Body & Constraints
| Trường | Kiểu dữ liệu | Bắt buộc | Ràng buộc kỹ thuật (Validation) | Mô tả chi tiết |
| :--- | :--- | :---: | :--- | :--- |
| `email` | `string (email)` | Có | Chuẩn Email RFC, tự động chuẩn hóa chữ thường (`lowercase`) và cắt khoảng trắng | Email dùng để đăng nhập và định danh duy nhất |
| `username` | `string` | Có | Độ dài từ 3 đến 50 ký tự, regex: `^[A-Za-z0-9_.-]+$` | Tên người dùng định danh duy nhất trong hệ thống |
| `password` | `string` | Có | `8 - 72` ký tự, tối đa `72` UTF-8 bytes; bắt buộc đủ **chữ hoa, chữ thường, chữ số, ký tự đặc biệt**; không lặp ≥ 4 ký tự liên tiếp; không thuộc danh sách mật khẩu phổ biến; không chứa `username` hoặc phần định danh `email` | Mật khẩu đạt chuẩn độ mạnh OWASP |
| `full_name` | `string` | Không | Tối đa 150 ký tự, tự động cắt khoảng trắng thừa | Họ và tên đầy đủ hiển thị của người dùng |
| `default_currency`| `string` | Không | Mặc định: `"VND"`. Độ dài đúng 3 ký tự (ISO 4217), phải tồn tại trong bảng `currencies` | Mã tiền tệ mặc định cho ví và báo cáo tài chính |

#### Request Body Example
```json
{
  "email": "user@example.com",
  "username": "financial_user",
  "password": "StrongPassword123@",
  "full_name": "Nguyễn Văn A",
  "default_currency": "VND"
}
```

#### Business Flow (Luồng xử lý nghiệp vụ)
1. **Rate Limit Check**: Kiểm tra hạn ngạch theo IP thực (chỉ tin `X-Forwarded-For` từ `TRUSTED_PROXIES`).
2. **Validation**: Kiểm tra cấu trúc dữ liệu và độ mạnh mật khẩu theo `UserCreate`.
3. **Kiểm tra tiền tệ & vai trò**: Xác thực mã `default_currency` và role mặc định `user`.
4. **Mã hóa mật khẩu**: Băm mật khẩu bằng **Bcrypt** trước khi ghi DB để giữ thời gian xử lý đồng nhất.
5. **Khởi tạo phiên làm việc (Session-Bound)**:
   - Sinh `session_id` (UUID v4), lưu IP, User-Agent và SHA-256 hash của `refresh_token` vào bảng `user_sessions` (hạn 30 ngày).
   - Sinh `access_token` (15 phút) chứa cả `sub`, `roles` và **`sid` (`session_id`)** để hỗ trợ thu hồi tức thời.
   - Ghi vết kiểm toán `USER_REGISTERED` vào `audit_logs`.

#### Response Specifications
- **Success Response (`201 Created`)**: Trả về `TokenPair { access_token, refresh_token, token_type: "bearer" }`.
- **Error Responses**:
  - `409 Conflict`: Email hoặc username đã tồn tại (`"Email or username is already registered"`).
  - `422 Unprocessable Entity`: Vi phạm chính sách độ mạnh mật khẩu hoặc dữ liệu không hợp lệ.
  - `429 Too Many Requests`: Vượt quá giới hạn tần suất đăng ký theo IP (kèm header `Retry-After`).

---

### 1.2. ĐĂNG NHẬP HỆ THỐNG (USER LOGIN)

Xác thực thông tin tài khoản, bảo vệ chống Brute Force & Timing User Enumeration, và cấp phát cặp token gắn phiên.

- **API Endpoint**: `POST /api/v1/auth/login`
- **Full URL**: `http://localhost:8000/api/v1/auth/login`
- **Authentication**: `None (Public)`
- **Rate Limit**: Tối đa `10 requests / 60 giây / IP` **và** `5 requests / 300 giây / (IP + Email)`.
- **HTTP Method**: `POST`

#### Business Flow (Luồng xử lý nghiệp vụ)
1. **Rate Limit Check**: Chặn sớm tần suất cao theo IP và theo cặp `(IP, sha256(email))`.
2. **Chống Timing Side-Channel Enumeration**:
   - Nếu `email` không tồn tại: Vẫn thực thi `bcrypt.checkpw` với hằng số `DUMMY_PASSWORD_HASH` để cân bằng thời gian CPU (~250ms) rồi trả lỗi chung `401 "Invalid email or password"`.
   - Nếu `email` tồn tại: Luôn thực thi `bcrypt.checkpw` trước khi kiểm tra trạng thái tài khoản; mọi trường hợp thất bại (sai mật khẩu, tài khoản bị khóa bởi Admin, hoặc đang bị tạm khóa Brute Force) đều trả thống nhất `401 "Invalid email or password"`.
3. **Chống Brute Force (Temporary Lockout 15 phút sau 5 lần sai)**:
   - Đối chiếu số sự kiện `LOGIN_FAILED` trong bảng `audit_logs` (trên composite index `ix_audit_logs_entity`) trong vòng 15 phút kể từ sau `users.last_login_at`.
   - Nếu nhập sai mật khẩu: Ghi `LOGIN_FAILED` vào `audit_logs`. Chạm ngưỡng **5 lần sai liên tiếp** sẽ kích hoạt khóa tạm thời **15 phút** (`ACCOUNT_TEMP_LOCKED`) và gửi email cảnh báo bảo mật qua `BackgroundTasks`.
4. **Đăng nhập thành công**: Cập nhật `last_login_at = now()` (tự động reset cửa sổ đếm lỗi), khởi tạo `UserSession`, ghi `LOGIN_SUCCESS` và trả về `TokenPair`.

#### Response Specifications
- **Success Response (`200 OK`)**: `TokenPair`.
- **Error Responses**:
  - `401 Unauthorized`: `"Invalid email or password"`.
  - `429 Too Many Requests`: Vượt ngưỡng thử đăng nhập (kèm header `Retry-After`).

---

### 1.3. LÀM MỚI ACCESS TOKEN & PHÁT HIỆN ĐÁNH CẮP PHIÊN (TOKEN REFRESH, ROTATION & REUSE DETECTION)

- **API Endpoint**: `POST /api/v1/auth/refresh`
- **Rate Limit**: Tối đa `30 requests / 60 giây / IP`.
- **HTTP Method**: `POST`

#### Business Flow (Luồng xử lý nghiệp vụ)
1. Giải mã JWT `type == "refresh"`, trích xuất `sub` (`user_id`) và `sid` (`session_id`).
2. Khóa bản ghi phiên trong `user_sessions` bằng `SELECT ... FOR UPDATE` chống Race Condition.
3. **Refresh Token Reuse Detection (Phát hiện dùng lại token cũ)**:
   - Nếu phiên `sid` tồn tại, đúng chủ sở hữu và chưa quá hạn `expires_at`, nhưng phiên đã bị thu hồi (`revoked_at IS NOT NULL`) **hoặc** mã băm SHA-256 không khớp (`hmac.compare_digest` trả `False`):
   - Hệ thống xác định có dấu hiệu đánh cắp / phát lại Refresh Token cũ → **Tự động thu hồi toàn bộ phiên đang hoạt động** của người dùng (`revoke_all_by_user_id`), ghi `audit_logs` (`REFRESH_TOKEN_REUSE_DETECTED`), commit DB và trả `401 Unauthorized`.
4. Nếu hợp lệ: Xoay vòng sinh `refresh_token` mới, cập nhật hash trong DB và cấp `access_token` mới có gắn `sid`.

---

### 1.4. ĐĂNG XUẤT & THU HỒI TỨC THỜI (USER LOGOUT & IMMEDIATE REVOCATION)

- **API Endpoint**: `POST /api/v1/auth/logout`
- **HTTP Method**: `POST`
- **Cơ chế thu hồi tức thời (0 giây)**:
  - Đánh dấu `revoked_at = now()` trên dòng `user_sessions`.
  - Vì mọi request nghiệp vụ qua `get_current_user` đều đối chiếu claim `sid` của `access_token` với trạng thái `revoked_at IS NULL` của `user_sessions`, cả `refresh_token` lẫn `access_token` của phiên đó đều **mất hiệu lực ngay lập tức (0 giây)**.
- **Success Response**: `204 No Content`.

---

### 1.5. QUÊN MẬT KHẨU & ĐẶT LẠI MẬT KHẨU QUA SMTP (FORGOT & RESET PASSWORD)

Quy trình khôi phục mật khẩu qua email SMTP bất đồng bộ với Opaque Token 256-bit băm một chiều:

```
[Client] ---> (1) POST /auth/forgot-password ---> Sinh Opaque Token 256-bit (lưu SHA-256 vào DB)
                                                  + Cooldown 120s + BackgroundTasks gửi SMTP Email
[Client] <--- (2) POST /auth/reset-password  <--- Người dùng mở link /reset-password?token=...
       |
       +---> Kiểm tra mật khẩu mạnh + Đánh dấu used_at + Thu hồi TOÀN BỘ phiên đăng nhập cũ (204)
```

#### Bước 1: Yêu cầu cấp lại mật khẩu (`POST /api/v1/auth/forgot-password`)
- **Rate Limit**: `5 requests / 15 phút / IP` + **Cooldown `120 giây` trên mỗi tài khoản**.
- **Request Body**: `{ "email": "user@example.com" }`
- **Business Flow**:
  1. **Chống Email Enumeration**: Dù email có tồn tại hay không, API luôn phản hồi đồng nhất `200 OK` với cùng thông điệp.
  2. **Cooldown bảo vệ link hợp lệ (120 giây)**: Nếu tài khoản vừa tạo một token đặt lại mật khẩu chưa quá 120 giây (`has_recent_active_token`), hệ thống giữ nguyên hiệu lực token đó và không gửi lặp email (ngăn spam SMTP và ngăn kẻ quấy rối làm hủy liên tục link hợp lệ của người dùng).
  3. **Sinh Opaque CSPRNG Token & Gửi SMTP nền**:
     - Sinh `raw_token = secrets.token_urlsafe(32)` (không bao giờ ghi `raw_token` ra log hệ thống).
     - Thu hồi các token cũ, lưu bản băm **SHA-256** vào bảng `password_reset_tokens` (hiệu lực 30 phút).
     - Đẩy tác vụ gửi email HTML/Plaintext chứa liên kết `{FRONTEND_BASE_URL}/reset-password?token={raw_token}` vào **FastAPI `BackgroundTasks`** qua `EmailService` (`STARTTLS` cổng 587 hoặc `SMTP_SSL` cổng 465).
- **Success Response (`200 OK`)**:
  ```json
  {
    "message": "Nếu email hợp lệ, hướng dẫn đặt lại mật khẩu đã được gửi."
  }
  ```

#### Bước 2: Xác nhận đặt lại mật khẩu mới (`POST /api/v1/auth/reset-password`)
- **Rate Limit**: `5 requests / 15 phút / IP`.
- **Request Body**:
  ```json
  {
    "token": "opaque-url-safe-token-from-email",
    "new_password": "NewStrongPassword456@"
  }
  ```
- **Constraints**: `new_password` bắt buộc thỏa mãn đầy đủ chính sách mật khẩu mạnh (hoa, thường, số, ký tự đặc biệt, không chứa email/username).
- **Business Flow**:
  1. Băm SHA-256 `token` và khóa bản ghi trong `password_reset_tokens` bằng `SELECT ... FOR UPDATE`.
  2. Kiểm tra token tồn tại, chưa hết hạn (`expires_at > now`), chưa sử dụng (`used_at IS NULL`) và chưa bị thu hồi (`revoked_at IS NULL`).
  3. Cập nhật `password_hash` bằng Bcrypt, đánh dấu `used_at = now` (đảm bảo chỉ dùng đúng 1 lần).
  4. **Thu hồi toàn bộ phiên đăng nhập hiện có** (`session_repo.revoke_all_by_user_id`), xóa trạng thái tạm khóa Brute Force, ghi `PASSWORD_RESET_COMPLETED` vào `audit_logs` và gửi email thông báo bảo mật.
- **Success Response**: `204 No Content`.
- **Error Responses**:
  - `401 Unauthorized`: `"Invalid or expired password reset token"`.
  - `422 Unprocessable Entity`: Mật khẩu mới không đạt chuẩn độ mạnh.
  - `429 Too Many Requests`: Vượt ngưỡng thử đặt lại mật khẩu.

---

### 1.6. ĐỔI MẬT KHẨU CHỦ ĐỘNG (CHANGE PASSWORD)

- **API Endpoint**: `PUT /api/v1/users/me/password`
- **Authentication**: `Bearer Token (JWT Access Token Required)`
- **Rate Limit**: `5 requests / 15 phút / user_id`.
- **Request Body**:
  ```json
  {
    "old_password": "StrongPassword123@",
    "new_password": "NewStrongPassword456@"
  }
  ```
- **Business Flow**:
  1. Kiểm tra `new_password != old_password` và đạt đầy đủ chính sách mật khẩu mạnh (không chứa `username`/`email`).
  2. Xác thực `old_password` bằng Bcrypt (`400 Bad Request` nếu sai).
  3. Cập nhật `password_hash`, **tự động thu hồi toàn bộ phiên đăng nhập trên các thiết bị khác** (`exclude_session_id = current_sid` để giữ nguyên phiên hiện tại của người dùng), ghi `PASSWORD_CHANGED` vào `audit_logs` và gửi email cảnh báo bảo mật.
- **Success Response**: `204 No Content`.

---

### 1.7. ĐĂNG NHẬP NHANH BẰNG GOOGLE OAUTH2 (GOOGLE IDENTITY SERVICES)

Hỗ trợ đăng nhập / đăng ký nhanh 1 chạm bằng Google ID Token (Google Identity Services — GIS). Hệ thống xác thực chữ ký RS256, `aud == GOOGLE_CLIENT_ID`, `iss`, `exp` và bắt buộc `email_verified == true`, sau đó cấp phát `TokenPair` gắn phiên (`sid`) giống hệt đăng nhập thường.

#### Bước 1: Lấy cấu hình OAuth Provider (`GET /api/v1/auth/providers`)
- **API Endpoint**: `GET /api/v1/auth/providers`
- **Authentication**: `None (Public)`
- **Mục đích cho Frontend**: Kiểm tra Google OAuth có đang bật trên Backend hay không và lấy `client_id` để khởi tạo nút **Google Identity Services** (`https://accounts.google.com/gsi/client`).
- **Success Response (`200 OK`)**:
  ```json
  {
    "google": {
      "enabled": true,
      "client_id": "your-client-id.apps.googleusercontent.com"
    }
  }
  ```

#### Bước 2: Đổi Google ID Token lấy cặp JWT phiên (`POST /api/v1/auth/google`)
- **API Endpoint**: `POST /api/v1/auth/google`
- **Authentication**: `None (Public)`
- **Rate Limit**: Tối đa `15 requests / 60 giây / IP`.
- **Request Body**:
  ```json
  {
    "id_token": "<credential_jwt_tu_google_identity_services>"
  }
  ```
- **Business Flow**:
  1. Xác thực Google ID Token (`RS256` / `tokeninfo`), kiểm tra chặt `aud`, `iss`, `exp` và `email_verified == true`.
  2. Tra cứu `(provider='google', provider_user_id=sub)` trong bảng `user_oauth_accounts`:
     - **Đã tồn tại**: Đăng nhập vào tài khoản tương ứng (`LOGIN_GOOGLE_SUCCESS`).
     - **Chưa có bản ghi OAuth nhưng trùng `email` đã có trong `users`**: Tự động liên kết tài khoản (`OAUTH_ACCOUNT_LINKED`) nếu tài khoản đang `active`.
     - **Người dùng hoàn toàn mới**: Tự động tạo `User` (`password_hash = NULL`, `username` tự sinh hợp lệ theo regex, vai trò `user`) + bản ghi `user_oauth_accounts` (`USER_REGISTERED_GOOGLE`).
  3. Từ chối tuyệt đối nếu `user.status != 'active'` (tài khoản bị Admin khóa).
  4. Khởi tạo `UserSession` gắn `sid` và trả về `TokenPair`.
- **Success Response (`200 OK`)**: `TokenPair { access_token, refresh_token, token_type: "bearer" }`.
- **Error Responses**:
  - `401 Unauthorized`: Token không hợp lệ, hết hạn, chưa xác minh email hoặc tài khoản đang bị khóa.
  - `429 Too Many Requests`: Vượt giới hạn tần suất theo IP.
  - `503 Service Unavailable`: `GOOGLE_OAUTH_ENABLED=false` hoặc chưa cấu hình `GOOGLE_CLIENT_ID`.
- **Lưu ý cho Frontend trên `GET /api/v1/users/me`**: Response trả thêm trường boolean `has_password` (`false` đối với người dùng chỉ đăng ký bằng Google và chưa đặt mật khẩu).

---

### 1.8. TỔNG HỢP CÁC LỚP PHÒNG THỦ BẢO MẬT (DEFENSE IN DEPTH)

1. **Session-Bound JWT & Thu hồi 0 giây**: `access_token` nhúng `sid` đối chiếu trực tiếp với `user_sessions` qua 1 câu truy vấn JOIN duy nhất, triệt tiêu khoảng trễ 15 phút sau khi đăng xuất hoặc đổi mật khẩu.
2. **Refresh Token Reuse Detection**: Phát hiện ngay hành vi phát lại refresh token cũ đã xoay vòng để phong tỏa toàn bộ phiên của tài khoản bị đe dọa.
3. **Chính sách mật khẩu mạnh & Giới hạn 72 UTF-8 Bytes**: Chặn cả lỗi cắt cụt ngầm của Bcrypt lẫn mật khẩu yếu/dễ đoán/chứa định danh cá nhân.
4. **Bounded Sliding-Window Rate Limiter & Trusted Proxy IP**: Chống tấn công cạn kiệt CPU (Bcrypt DoS), chống tràn bộ nhớ RAM (LRU 10.000 khóa) và chống giả mạo `X-Forwarded-For`.
5. **Temporary Brute-Force Lockout không xâm phạm Schema**: Tận dụng bảng kiểm toán `audit_logs` (index `ix_audit_logs_entity`) kết hợp `users.last_login_at` để tạm khóa 15 phút sau 5 lần sai liên tiếp mà không làm khóa vĩnh viễn tài khoản.
6. **Anti-User Enumeration & Timing Equalization**: Sử dụng `DUMMY_PASSWORD_HASH` trên `/auth/login` và gửi SMTP qua `BackgroundTasks` trên `/auth/forgot-password`.
7. **HTTP Security Headers & No-Store Cache**: Tự động gắn `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` (bảo vệ `?token=` trên URL reset) và `Cache-Control: no-store` cho toàn bộ nhóm endpoint xác thực.

---

# 2. MODULE D: GIAO DỊCH, DANH MỤC, CHUYỂN TIỀN & ĐÍNH KÈM (DANH MỤC SỐ 4)

Module D đảm nhiệm việc quản lý thu / chi thực tế, hệ thống danh mục phân cấp, luồng chuyển tiền đa tài khoản và tệp đính kèm hóa đơn.

---

### 2.1. QUẢN LÝ DANH MỤC & DANH MỤC CON (CATEGORIES & SUBCATEGORIES)

- **GET `/api/v1/categories`**: Liệt kê các danh mục khả dụng (danh mục mặc định hệ thống + danh mục người dùng tự định nghĩa). Query params: `kind` (`income` | `expense`), `include_inactive` (`true` | `false`).
- **POST `/api/v1/categories`**: Tạo danh mục tùy chỉnh người dùng (`code`, `name`, `kind`). Mã `code` là duy nhất trên phạm vi người dùng.
- **PATCH `/api/v1/categories/{id}`**: Cập nhật tên hoặc trạng thái kích hoạt của danh mục tùy chỉnh. (Danh mục hệ thống là read-only).
- **GET `/api/v1/categories/{id}/subcategories`**: Liệt kê danh mục con của danh mục chỉ định.
- **POST `/api/v1/categories/{id}/subcategories`**: Thêm danh mục con mới vào danh mục tùy chỉnh.
- **PATCH `/api/v1/categories/{id}/subcategories/{sub_id}`**: Cập nhật tên / trạng thái danh mục con tùy chỉnh.

---

### 2.2. QUẢN LÝ GIAO DỊCH THU / CHI (TRANSACTIONS)

- **POST `/api/v1/transactions`**: Tạo giao dịch thu/chi (`201 Created`).
  - Tự động kiểm tra số dư và cập nhật số dư tài khoản nguyên tử (`atomic balance update`).
  - Chống thấu chi (`overdraft prevention`) nếu tài khoản không bật `allow_negative`, hoặc giới hạn bởi `credit_limit`.
  - Hỗ trợ mã băm chống trùng lặp `dedup_hash` (64 ký tự hex SHA-256).
- **GET `/api/v1/transactions`**: Liệt kê danh sách giao dịch với bộ lọc phân trang:
  - `account_id`: Lọc theo tài khoản.
  - `kind`: `income` hoặc `expense`.
  - `category_id`: Lọc theo danh mục.
  - `from_date` / `to_date`: Lọc theo khoảng thời gian giao dịch.
  - `offset` / `limit`: Phân trang dữ liệu.
- **GET `/api/v1/transactions/{id}`**: Lấy chi tiết một giao dịch theo UUID.
- **PATCH `/api/v1/transactions/{id}`**: Chỉnh sửa giao dịch (loại, số tiền, ngày, danh mục, mô tả, merchant).
  - Tự động tính chênh lệch (`net_delta = new_delta - old_delta`) và cập nhật số dư nguyên tử.
- **DELETE `/api/v1/transactions/{id}`**: Xóa giao dịch (`204 No Content`).
  - Hoàn tác số dư tài khoản nguyên tử.

---

### 2.3. CHUYỂN TIỀN GIỮA CÁC TÀI KHOẢN (TRANSFERS)

- **POST `/api/v1/transfers`**: Thực hiện chuyển khoản nội bộ giữa hai tài khoản cùng người dùng (`201 Created`).
  - Ràng buộc: `from_account_id != to_account_id`.
  - Hỗ trợ chuyển đổi ngoại tệ: tự động áp dụng `to_amount` và tỷ giá `exchange_rate`.
  - Trừ tiền tài khoản nguồn và cộng tiền tài khoản đích trong cùng một database transaction với cơ chế chống deadlock.
  - Hỗ trợ `idempotency_key` để chống gọi trùng request.
- **GET `/api/v1/transfers`**: Liệt kê lịch sử chuyển tiền, hỗ trợ lọc theo tài khoản gửi, tài khoản nhận, ngày tháng.
- **GET `/api/v1/transfers/{id}`**: Xem chi tiết lệnh chuyển khoản.

---

### 2.4. QUẢN LÝ NHÃN PHÂN LOẠI (TAGS)

- **GET `/api/v1/tags`**: Liệt kê nhãn người dùng.
- **POST `/api/v1/tags`**: Tạo nhãn mới (`name`, `color` dạng HEX `#RRGGBB`).
- **PATCH `/api/v1/tags/{id}`**: Cập nhật nhãn.
- **DELETE `/api/v1/tags/{id}`**: Xóa nhãn.
- **GET `/api/v1/transactions/{id}/tags`**: Lấy danh sách nhãn gắn trên giao dịch.
- **POST `/api/v1/transactions/{id}/tags`**: Gắn danh sách nhãn vào giao dịch (`tag_ids`).
- **DELETE `/api/v1/transactions/{id}/tags/{tag_id}`**: Gỡ nhãn khỏi giao dịch.

---

### 2.5. TỆP ĐÍNH KÈM HÓA ĐƠN (TRANSACTION ATTACHMENTS)

- **POST `/api/v1/transactions/{id}/attachments`**: Tải tệp hóa đơn đính kèm (`multipart/form-data`). Giới hạn dung lượng tối đa **10MB** theo ràng buộc database `ck_attachments_max_size`.
- **GET `/api/v1/transactions/{id}/attachments`**: Liệt kê các tệp đính kèm của giao dịch.
- **GET `/api/v1/transactions/{id}/attachments/{attachment_id}/download`**: Tải về tệp đính kèm.
- **DELETE `/api/v1/transactions/{id}/attachments/{attachment_id}`**: Xóa tệp đính kèm và giải phóng bộ nhớ đĩa.


---

# 3. MODULE E: IMPORT SAO KÊ 2 PHA (DANH MỤC SỐ 5)

Module E đảm nhiệm quy trình nạp dữ liệu giao dịch hàng loạt từ sao kê ngân hàng theo mô hình **2 pha an toàn: Xem trước nháp (Preview / Staging) $\to$ Duyệt & Ghi sổ chính thức (Confirm / Finalize)**.

---

### 3.1. TẢI FILE SAO KÊ ĐỂ XEM TRƯỚC (PREVIEW / STAGING)

- **API Endpoint**: `POST /api/v1/imports/preview`
- **HTTP Method**: `POST`
- **Request Format**: `multipart/form-data`
  - `account_id`: UUID của tài khoản nhận sao kê.
  - `file`: Tệp CSV (`.csv` mã hóa UTF-8 hoặc UTF-8-BOM) hoặc Excel (`.xlsx`), kích thước tối đa 10MB (`MAX_IMPORT_SIZE`), giới hạn tối đa 10,000 dòng.
- **Business Flow**:
  1. Tính mã băm `file_hash` SHA-256 từ toàn bộ nội dung tệp.
  2. Kiểm tra chống nạp trùng: nếu `(account_id, file_hash)` đã tồn tại ở trạng thái `confirmed`, chặn và trả về mã lỗi `409 Conflict`.
  3. Duyệt và kiểm tra tính hợp lệ từng dòng: định dạng ngày tháng, hướng thu/chi (`income`/`expense`), số tiền dương hợp lệ, tính mã băm chống trùng lặp `dedup_hash`.
  4. Phân loại trạng thái dòng:
     - `valid`: Dòng hợp lệ, sẵn sàng nạp.
     - `duplicate`: Dòng bị trùng lặp với giao dịch đã có trong database hoặc lặp lại trong chính file tải lên.
     - `invalid`: Dòng lỗi cú pháp, thiếu cột bắt buộc, hoặc sai định dạng số/ngày.
  5. Lưu lô import nháp vào `import_batches` với trạng thái `staged`, thiết lập thời hạn hết hạn `expires_at` là **24 giờ**.
  6. Lưu chi tiết toàn bộ các dòng vào `import_rows`.
- **Response**: `201 Created` trả về `ImportPreviewResponse` gồm thống kê số dòng và danh sách dòng đã parse.

---

### 3.2. DANH SÁCH & CHI TIẾT LÔ IMPORT

- **GET `/api/v1/imports/batches`**: Liệt kê lịch sử các đợt import của người dùng. Query params: `account_id`, `offset`, `limit`.
- **GET `/api/v1/imports/batches/{batch_id}`**: Lấy chi tiết một đợt import kèm toàn bộ danh sách các dòng preview để người dùng rà soát hoặc chọn lại danh mục trước khi confirm.

---

### 3.3. XÁC NHẬN GHI SỔ GIAO DỊCH (CONFIRM / FINALIZE)

- **API Endpoint**: `POST /api/v1/imports/batches/{batch_id}/confirm`
- **Request Body**:
  ```json
  {
    "category_choices": [
      {
        "row_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
        "category_id": 1,
        "subcategory_id": 2
      }
    ]
  }
  ```
- **Business Flow**:
  1. Kiểm tra trạng thái lô: bắt buộc phải là `staged` và chưa hết hạn (`expires_at > now`). Nếu quá hạn, tự động chuyển thành `expired` và báo lỗi `422`.
  2. Lọc các dòng có trạng thái `valid`.
  3. Gán danh mục người dùng đã chọn vào từng dòng, kiểm tra tính hợp lệ của cặp `(category_id, subcategory_id)`.
  4. Tính toán tổng số tiền thay đổi (`net_delta = sum(income) - sum(expense)`).
  5. Cập nhật số dư tài khoản nguyên tử (`atomic update`) qua `AccountRepository.update_balance_atomic`. Nếu vi phạm thấu chi hoặc hạn mức tín dụng, rollback toàn bộ và báo lỗi `409`.
  6. Tạo các bản ghi giao dịch chính thức trong bảng `transactions` với `source = 'import'`, `import_batch_id = batch.id`.
  7. Liên kết ngược `transaction_id` vào từng bản ghi `import_rows` và đổi trạng thái thành `imported`.
  8. Cập nhật `import_batches.status = 'confirmed'`, ghi nhận `confirmed_at = now` và `imported_rows`.
- **Response**: `200 OK` trả về `ImportConfirmation(id, status, imported_rows)`.

---

### 3.4. HỦY LÔ NHÁP (CANCEL BATCH)

- **API Endpoint**: `DELETE /api/v1/imports/batches/{batch_id}`
- **Quy tắc**: Chỉ cho phép xóa/hủy các lô nháp chưa confirm (`staged`, `expired`, `failed`). Không được phép hủy lô đã `confirmed` để bảo vệ tính toàn vẹn của sổ giao dịch. Trả về `204 No Content`.

---

## 4. MODULE F: NGÂN SÁCH & CẢNH BÁO CHI TIÊU (DANH MỤC SỐ 6)

Module F chịu trách nhiệm quản lý kế hoạch tài chính, hạn mức chi tiêu định kỳ, tự động tính toán tiến độ thực chi đối soát với các giao dịch, và kích hoạt các mức cảnh báo chi tiêu sớm.

### 4.1. QUẢN LÝ KỲ NGÂN SÁCH (BUDGETS)

- **POST `/api/v1/budgets`**: Tạo kỳ ngân sách mới.
  - **Request Body**:
    ```json
    {
      "name": "Ngân sách sinh hoạt Tháng 11",
      "period_type": "monthly",
      "start_date": "2026-11-01",
      "end_date": "2026-11-30",
      "total_limit": 15000000.00,
      "categories": [
        {
          "category_id": 1,
          "limit_amount": 5000000.00,
          "warn_percent": 80
        }
      ]
    }
    ```
  - **Quy tắc**:
    - `period_type` hợp lệ: `monthly`, `quarterly`, `yearly`, `custom`.
    - Ràng buộc ngày: `end_date >= start_date`.
    - `total_limit > 0`.
    - Tổng hạn mức các danh mục con trong kỳ không được vượt quá `total_limit`.
    - Chỉ cho phép gán danh mục có `kind = 'expense'`.
- **GET `/api/v1/budgets`**: Danh sách ngân sách của người dùng. Query params: `status` (`active`, `archived`), `offset`, `limit`.
- **GET `/api/v1/budgets/{id}`**: Lấy chi tiết kỳ ngân sách kèm các danh mục đã phân bổ.
- **PUT `/api/v1/budgets/{id}`**: Cập nhật thông tin ngân sách (tên, chu kỳ, ngày, hạn mức, trạng thái).
- **DELETE `/api/v1/budgets/{id}`**: Xóa kỳ ngân sách và các hạn mức, cảnh báo phụ thuộc (`CASCADE`).

---

### 4.2. PHÂN BỔ HẠN MỨC DANH MỤC (BUDGET CATEGORIES)

- **POST `/api/v1/budgets/{id}/categories`**: Gán danh mục chi tiêu vào ngân sách.
  - **Request Body**:
    ```json
    {
      "category_id": 2,
      "limit_amount": 3000000.00,
      "warn_percent": 85
    }
    ```
  - **Composite FK**: Cơ sở dữ liệu bảo vệ toàn vẹn qua khóa ngoại kép `(category_id, category_kind) -> transaction_categories(id, kind)` với `category_kind = 'expense'`.
  - **Unique**: `UNIQUE (budget_id, category_id)` chống gán trùng một danh mục hai lần trong cùng một kỳ ngân sách.
- **PUT `/api/v1/budgets/{id}/categories/{category_id}`**: Điều chỉnh hạn mức hoặc ngưỡng cảnh báo (%) của danh mục.
- **DELETE `/api/v1/budgets/{id}/categories/{category_id}`**: Gỡ danh mục khỏi ngân sách.

---

### 4.3. TÍNH TOÁN TIẾN ĐỘ CHI TIÊU THỰC TẾ (BUDGET PROGRESS)

- **API Endpoint**: `GET /api/v1/budgets/{id}/progress`
- **Business Logic**:
  1. Truy vấn các giao dịch chi tiêu (`transactions` có `kind = 'expense'`, `user_id = budget.user_id`) phát sinh trong khoảng thời gian `start_date` đến `end_date`.
  2. Tính tổng số tiền đã chi (`spent_amount`), số tiền còn lại (`remaining_amount`), và tỷ lệ % đã dùng (`percent_used`) cho từng danh mục.
  3. Tính tổng số tiền thực chi trên toàn bộ ngân sách và tỷ lệ phần trăm chung (`overall_percent_used`).
  4. Xác định cờ trạng thái: `is_warning` (`percent_used >= warn_percent`), `is_exceeded` (`percent_used >= 100%`).
  5. Tự động kiểm tra và ghi nhận các sự kiện cảnh báo mới vào `budget_alert_events`.

---

### 4.4. CẢNH BÁO NGƯỠNG & DB IDEMPOTENCY (ALERT EVENTS)

- **API Endpoint**: `GET /api/v1/budgets/{id}/alerts`
- **Mức cảnh báo**:
  - `warning`: Kích hoạt khi chi tiêu đạt đến hoặc vượt ngưỡng `warn_percent` (mặc định 80%).
  - `exceeded`: Kích hoạt khi chi tiêu vượt quá 100% hạn mức danh mục.
- **DB-Level Idempotency**:
  - Ràng buộc duy nhất `uq_alert_once UNIQUE (budget_category_id, level)` ngăn chặn tuyệt đối việc phát sinh cảnh báo kép hoặc gửi trùng lặp thông báo nhiều lần trong cùng một kỳ ngân sách.


---

# 5. MODULE H: MỤC TIÊU TIẾT KIỆM (SAVINGS GOALS & CONTRIBUTIONS)

Module H đảm nhiệm việc quản lý các kế hoạch tích lũy tài chính dài hạn và ngắn hạn của người dùng, theo dõi tiến độ hoàn thành theo thời gian thực (Công thức F7), và thực hiện luồng nghiệp vụ cốt lõi **W11 — Góp tiền vào mục tiêu tiết kiệm** bảo đảm tính nguyên tử đa bảng, khóa tài nguyên theo thứ tự chống deadlock và xử lý tranh chấp đa luồng tuần tự hóa (Serialized Critical Section).

---

### SƠ ĐỒ LIÊN KẾT BẢNG DỮ LIỆU (ERD)

```mermaid
erDiagram
    users ||--o{ savings_goals : "sở hữu (user_id)"
    savings_goals ||--o{ goal_contributions : "nhận đóng góp (goal_id)"
    transactions ||--o| goal_contributions : "giao dịch trích tiền 1-1 (transaction_id)"
    accounts ||--o{ transactions : "trừ số dư ví nguồn"
    transaction_categories ||--o{ transactions : "danh mục hệ thống code=SAVING"
    users ||--o{ notifications : "nhận thông báo goal_achieved"
    users ||--o{ audit_logs : "ghi vết CREATE/CONTRIBUTE/CANCEL"
```

---

### VÒNG ĐỜI TRẠNG THÁI CỦA MỤC TIÊU (`savings_goals.status`)

```mermaid
stateDiagram-v2
    [*] --> active : "POST /goals (current_amount = 0)"
    active --> active : "POST /contributions (current_amount < target_amount)"
    active --> achieved : "POST /contributions (current_amount >= target_amount, gán achieved_at)"
    active --> cancelled : "POST /cancel (giữ nguyên lịch sử đóng góp, không hoàn tiền)"
    achieved --> [*]
    cancelled --> [*]
```

---

### CÔNG THỨC TÍNH TOÁN TIẾN ĐỘ TÀI CHÍNH (CÔNG THỨC F7)

Mọi phản hồi thông tin mục tiêu tiết kiệm đều được hệ thống tự động tính toán thời gian thực theo múi giờ cá nhân của người dùng (`user.timezone`):

1. **Số tiền còn thiếu (`remaining`)**:
   $$\text{remaining} = \max(0, \text{target\_amount} - \text{current\_amount})$$
2. **Tiến độ tích lũy (`progress_percent`)**:
   $$\text{progress\_percent} = \min\left(100.0, \operatorname{round}\left(\frac{\text{current\_amount}}{\text{target\_amount}} \times 100, 1\right)\right)$$
3. **Số ngày còn lại đến hạn chót (`days_remaining`)**:
   - Nếu `deadline` có giá trị: $\text{days\_remaining} = \max(0, (\text{deadline} - \text{today}).\text{days})$.
   - Nếu không thiết lập `deadline`: `null`.
4. **Số tiền cần góp trung bình mỗi tháng (`monthly_needed`)**:
   - Nếu $\text{remaining} = 0$: $0.00$.
   - Nếu không có `deadline` hoặc $\text{days\_remaining} = 0$: `null`.
   - Ngược lại: $\text{monthly\_needed} = \operatorname{round}\left(\frac{\text{remaining}}{\max(1, \lceil \text{days\_remaining} / 30.0 \rceil)}, 2\right)$.

---

### 5.1. TẠO MỤC TIÊU TIẾT KIỆM MỚI (CREATE GOAL)

Khởi tạo một mục tiêu tích lũy mới cho người dùng đã xác thực.

- **API Endpoint**: `POST /api/v1/goals`
- **Full URL**: `http://localhost:8000/api/v1/goals`
- **Authentication**: `Bearer Token (JWT Access Token Required)`
- **HTTP Method**: `POST`
- **Request Headers**:
  - `Authorization: Bearer <access_token>`
  - `Content-Type: application/json`

#### Request Body & Constraints
| Trường | Kiểu dữ liệu | Bắt buộc | Ràng buộc kỹ thuật | Mô tả chi tiết |
| :--- | :--- | :---: | :--- | :--- |
| `name` | `string` | Có | 1 - 100 ký tự, `strip_whitespace`, duy nhất theo từng user (`uq_goals_user_name`) | Tên mục tiêu tiết kiệm (ví dụ: "Quỹ mua xe SH", "Quỹ du lịch Hàn Quốc") |
| `target_amount` | `decimal` | Có | `target_amount > 0`, làm tròn 2 chữ số thập phân (`ck_goals_target_positive`) | Số tiền mục tiêu cần tích lũy |
| `deadline` | `date (YYYY-MM-DD)` | Không | Phải lớn hơn ngày hôm nay (`deadline > today`) theo múi giờ người dùng (`BR-G01`) | Hạn chót dự kiến đạt mục tiêu |
| `description` | `string` | Không | Tối đa 500 ký tự | Ghi chú hoặc mô tả chi tiết kế hoạch |

#### Request Body Example
```json
{
  "name": "Quỹ du lịch Nhật Bản",
  "target_amount": 50000000.00,
  "deadline": "2027-04-30",
  "description": "Ngắm hoa anh đào cùng gia đình"
}
```

#### Business Flow (Luồng xử lý nghiệp vụ)
1. **Trích xuất thông tin người dùng**: Đọc `user` từ dependency `get_current_user`.
2. **Kiểm tra hạn chót (BR-G01)**: Lấy ngày hôm nay theo múi giờ `user.timezone` (mặc định `Asia/Ho_Chi_Minh`). Nếu `deadline <= today`, ném lỗi `422 INVALID_DEADLINE`.
3. **Kiểm tra tên duy nhất (BR-G01)**: Gọi `goal_repo.exists_by_name(user.id, payload.name)`. Nếu đã tồn tại, ném lỗi `409 GOAL_NAME_TAKEN`.
4. **Khởi tạo bản ghi**: Tạo `SavingsGoal` với `status = 'active'`, `current_amount = 0.00`, `achieved_at = null`.
5. **Ghi vết kiểm toán**: Gọi `audit_repo.log(action='CREATE_GOAL', ...)`.
6. **Commit & Return**: Lưu vào database, tự động tính toán các trường F7 và phản hồi `201 Created`.

#### Response Specifications
- **Success Response (`201 Created`)**:
  ```json
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Quỹ du lịch Nhật Bản",
    "description": "Ngắm hoa anh đào cùng gia đình",
    "target_amount": 50000000.00,
    "current_amount": 0.00,
    "deadline": "2027-04-30",
    "status": "active",
    "achieved_at": null,
    "remaining": 50000000.00,
    "progress_percent": 0.0,
    "days_remaining": 546,
    "monthly_needed": 2631578.95,
    "created_at": "2026-10-31T20:00:00Z",
    "updated_at": "2026-10-31T20:00:00Z"
  }
  ```
- **Error Responses**:
  - `409 Conflict`: Tên mục tiêu đã tồn tại.
    ```json
    { "code": "GOAL_NAME_TAKEN", "message": "A goal with name 'Quỹ du lịch Nhật Bản' already exists" }
    ```
  - `422 Unprocessable Content`: Hạn chót trong quá khứ hoặc hôm nay.
    ```json
    { "code": "INVALID_DEADLINE", "message": "Deadline must be strictly in the future (after today in user timezone)" }
    ```

---

### 5.2. DANH SÁCH MỤC TIÊU TIẾT KIỆM (LIST GOALS)

Truy vấn danh sách mục tiêu tiết kiệm của người dùng hiện tại kèm các trường tiến độ F7.

- **API Endpoint**: `GET /api/v1/goals`
- **Full URL**: `http://localhost:8000/api/v1/goals`
- **Authentication**: `Bearer Token`
- **HTTP Method**: `GET`
- **Query Parameters**:
  | Tham số | Kiểu | Bắt buộc | Mặc định | Mô tả |
  | :--- | :--- | :---: | :--- | :--- |
  | `status` | `string` | Không | `null` | Lọc theo trạng thái: `active`, `achieved`, `cancelled`. Nếu bỏ trống, trả về tất cả. |
  | `offset` | `integer` | Không | `0` | Vị trí bắt đầu phân trang ($\ge 0$). |
  | `limit` | `integer` | Không | `50` | Số lượng bản ghi tối đa trên một trang ($1 \le \text{limit} \le 100$). |

#### Sắp xếp dữ liệu (Query Q10)
Kết quả được sắp xếp tự động theo nguyên tắc ưu tiên nghiệp vụ:
1. `status = 'active'` hiển thị lên đầu tiên.
2. `deadline ASC NULLS LAST`: Mục tiêu có hạn chót gần nhất xếp trước; mục tiêu không có hạn chót xếp sau.
3. `created_at DESC`: Mục tiêu mới tạo xếp trước.

#### Response Specifications
- **Success Response (`200 OK`)**:
  ```json
  [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Quỹ du lịch Nhật Bản",
      "description": "Ngắm hoa anh đào cùng gia đình",
      "target_amount": 50000000.00,
      "current_amount": 10000000.00,
      "deadline": "2027-04-30",
      "status": "active",
      "achieved_at": null,
      "remaining": 40000000.00,
      "progress_percent": 20.0,
      "days_remaining": 546,
      "monthly_needed": 2105263.16,
      "created_at": "2026-10-31T20:00:00Z",
      "updated_at": "2026-10-31T20:00:00Z"
    }
  ]
  ```

---

### 5.3. CHI TIẾT MỤC TIÊU & LỊCH SỬ ĐÓNG GÓP (GET GOAL DETAIL)

Lấy thông tin chi tiết của một mục tiêu cụ thể kèm toàn bộ lịch sử các lần trích tiền đóng góp.

- **API Endpoint**: `GET /api/v1/goals/{id}`
- **Full URL**: `http://localhost:8000/api/v1/goals/{id}`
- **Authentication**: `Bearer Token`
- **HTTP Method**: `GET`
- **Path Parameters**:
  - `id` (`UUID`): Mã định danh duy nhất của mục tiêu tiết kiệm.

#### Response Specifications
- **Success Response (`200 OK`)**:
  ```json
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Quỹ du lịch Nhật Bản",
    "description": "Ngắm hoa anh đào cùng gia đình",
    "target_amount": 50000000.00,
    "current_amount": 10000000.00,
    "deadline": "2027-04-30",
    "status": "active",
    "achieved_at": null,
    "remaining": 40000000.00,
    "progress_percent": 20.0,
    "days_remaining": 546,
    "monthly_needed": 2105263.16,
    "created_at": "2026-10-31T20:00:00Z",
    "updated_at": "2026-10-31T20:00:00Z",
    "contributions": [
      {
        "id": "770e8400-e29b-41d4-a716-446655440002",
        "goal_id": "550e8400-e29b-41d4-a716-446655440000",
        "transaction_id": "660e8400-e29b-41d4-a716-446655440001",
        "amount": 10000000.00,
        "contributed_at": "2026-10-31T20:15:00Z"
      }
    ]
  }
  ```
- **Error Responses**:
  - `404 Not Found`: Không tìm thấy mục tiêu hoặc mục tiêu thuộc người dùng khác.
    ```json
    { "code": "GOAL_NOT_FOUND", "message": "Goal not found" }
    ```

---

### 5.4. CẬP NHẬT MỤC TIÊU TIẾT KIỆM (UPDATE GOAL)

Chỉnh sửa thông tin kế hoạch của mục tiêu đang trong trạng thái kích hoạt.

- **API Endpoint**: `PATCH /api/v1/goals/{id}`
- **Full URL**: `http://localhost:8000/api/v1/goals/{id}`
- **Authentication**: `Bearer Token`
- **HTTP Method**: `PATCH`

#### Request Body (Tất cả các trường đều là tùy chọn)
| Trường | Kiểu dữ liệu | Ràng buộc kỹ thuật | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `name` | `string` | 1 - 100 ký tự | Tên mục tiêu mới (không được trùng lặp với mục tiêu khác của user) |
| `target_amount` | `decimal` | `target_amount >= current_amount` (`BR-G09`) | Hạn mức mục tiêu mới. Không được nhỏ hơn số tiền đã tích lũy |
| `deadline` | `date (YYYY-MM-DD)` | Phải lớn hơn ngày hôm nay (`BR-G01`) | Hạn chót mới |
| `description` | `string` | Tối đa 500 ký tự | Mô tả kế hoạch |

#### Business Rules
1. **Chỉ sửa khi `active`**: Nếu mục tiêu đã `achieved` hoặc `cancelled`, ném lỗi `409 GOAL_NOT_ACTIVE`.
2. **Bảo vệ số tiền đã tích lũy (`BR-G09`)**: Nếu người dùng hạ `target_amount < current_amount`, ném lỗi `422 GOAL_OVER_TARGET` để ngăn chặn trạng thái bất toàn vẹn (tích lũy vượt hạn mức).

---

### 5.5. HỦY MỤC TIÊU TIẾT KIỆM (CANCEL GOAL)

Hủy bỏ mục tiêu tiết kiệm khi người dùng không còn nhu cầu tiếp tục kế hoạch.

- **API Endpoint**: `POST /api/v1/goals/{id}/cancel`
- **Full URL**: `http://localhost:8000/api/v1/goals/{id}/cancel`
- **Authentication**: `Bearer Token`
- **HTTP Method**: `POST`

#### Business Flow & Constraints (BR-G08)
1. **Kiểm tra trạng thái**: Khóa hàng bằng `SELECT ... FOR UPDATE`. Mục tiêu bắt buộc phải đang ở trạng thái `active`. Nếu đã `achieved` hoặc `cancelled`, ném lỗi `409 GOAL_NOT_ACTIVE`.
2. **Chuyển trạng thái**: Cập nhật `status = 'cancelled'`.
3. **Bảo toàn số dư và lịch sử**: Hệ thống **không tự động hoàn tiền** ngược lại vào ví nguồn (vì tiền thực tế người dùng đã bỏ riêng ra cho mục tiêu này và các giao dịch chi tiêu `source='goal'` đã ghi vào sổ cái). Lịch sử đóng góp được giữ nguyên để đối soát.
4. **Ghi vết kiểm toán**: Ghi `audit_logs` với hành động `CANCEL_GOAL`.
5. **Phản hồi**: `200 OK` trả về thông tin mục tiêu sau khi hủy.

---

### 5.6. GÓP TIỀN VÀO MỤC TIÊU TIẾT KIỆM (CONTRIBUTE — CORE WORKFLOW W11)

> [!IMPORTANT]
> Đây là **1 trong 3 luồng nghiệp vụ cốt lõi đăng ký bảo vệ của hệ thống**. Luồng này bắt buộc thực hiện theo mô hình Unit of Work trong **1 Transaction cơ sở dữ liệu duy nhất**, áp dụng khóa tài nguyên tuần tự chống deadlock, và xử lý tranh chấp đa luồng tuần tự hóa (Serialized Critical Section).

- **API Endpoint**: `POST /api/v1/goals/{id}/contributions`
- **Full URL**: `http://localhost:8000/api/v1/goals/{id}/contributions`
- **Authentication**: `Bearer Token`
- **HTTP Method**: `POST`

#### Request Body & Constraints
| Trường | Kiểu dữ liệu | Bắt buộc | Ràng buộc kỹ thuật | Mô tả chi tiết |
| :--- | :--- | :---: | :--- | :--- |
| `account_id` | `UUID` | Có | Phải thuộc quyền sở hữu của user, không bị `is_archived` | Mã ví nguồn trích tiền tiết kiệm |
| `amount` | `decimal` | Có | `amount > 0`, làm tròn 2 chữ số thập phân (`ck_gc_amount_positive`) | Số tiền nạp vào mục tiêu |

#### Request Body Example
```json
{
  "account_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "amount": 2000000.00
}
```

#### Quy trình 11 bước thực thi chi tiết (Core Workflow W11)
```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Service as GoalService
    participant DB as PostgreSQL (Single Tx)
    participant Account as Account & Balance
    participant TxRepo as Transactions (source='goal')
    participant GoalRepo as SavingsGoal & Contributions
    participant Notif as Notifications (Idempotent)

    Client->>Service: POST /goals/{id}/contributions (account_id, amount)
    Note over Service,DB: Bước 1: Khóa Goal trước (SELECT FOR UPDATE)
    Service->>DB: goal_repo.get_for_update(goal_id, user_id)
    DB-->>Service: goal record (LOCKED)
    
    Note over Service: Bước 2-4: Kiểm tra trạng thái & hạn mức
    alt goal.status != 'active'
        Service-->>Client: 409 GOAL_NOT_ACTIVE
    else current_amount + amount > target_amount
        Service-->>Client: 422 GOAL_OVER_TARGET
    end

    Note over Service,DB: Bước 5: Khóa Account sau (Anti-Deadlock Lock Ordering)
    Service->>DB: account_repo.get_for_update(account_id, user_id)
    DB-->>Service: account record (LOCKED)
    alt account.is_archived
        Service-->>Client: 422 ACCOUNT_ARCHIVED
    else account.currency_code != user.default_currency
        Service-->>Client: 422 CURRENCY_MISMATCH
    end

    Note over Service,DB: Bước 6-8: Trừ tiền ví & Ghi giao dịch chi tiêu
    Service->>DB: category_repo.get_system_by_code('SAVING')
    Service->>TxRepo: create_transaction(kind='expense', source='goal', amount)
    Service->>Account: update_balance_atomic(account_id, -amount)
    alt new_balance is None (Số dư ví không đủ)
        Service->>DB: ROLLBACK Transaction
        Service-->>Client: 422 INSUFFICIENT_FUNDS
    end

    Note over Service,DB: Bước 9-10: Ghi nhận đóng góp & Tăng tiến độ Goal
    Service->>GoalRepo: add_contribution(goal_id, tx_id, amount)
    Service->>GoalRepo: increment_current_atomic(goal_id, amount)
    
    opt Nếu current_amount >= target_amount (Cán đích 100%)
        Note over Service,Notif: Bước 10b: Chuyển 'achieved' & Sinh Notification Idempotent
        Service->>GoalRepo: status = 'achieved', achieved_at = now
        Service->>Notif: create_if_absent(idempotency_key = 'goal_achieved:{goal_id}')
    end

    Note over Service,DB: Bước 11: Audit log & Commit duy nhất
    Service->>DB: audit_repo.log('CONTRIBUTE_GOAL')
    Service->>DB: COMMIT Transaction (Giải phóng Row Locks)
    Service-->>Client: 201 Created (GoalContributeResponse)
```

#### Response Specifications
- **Success Response (`201 Created`)**:
  ```json
  {
    "contribution": {
      "id": "770e8400-e29b-41d4-a716-446655440002",
      "goal_id": "550e8400-e29b-41d4-a716-446655440000",
      "transaction_id": "660e8400-e29b-41d4-a716-446655440001",
      "amount": 2000000.00,
      "contributed_at": "2026-10-31T20:30:00Z"
    },
    "goal": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Quỹ du lịch Nhật Bản",
      "target_amount": 50000000.00,
      "current_amount": 12000000.00,
      "deadline": "2027-04-30",
      "status": "active",
      "achieved_at": null,
      "remaining": 38000000.00,
      "progress_percent": 24.0,
      "days_remaining": 546,
      "monthly_needed": 2000000.00
    },
    "account": {
      "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      "new_balance": 23000000.00
    }
  }
  ```
- **Error Responses**:
  - `404 Not Found`: Mục tiêu hoặc ví không tồn tại (`GOAL_NOT_FOUND`, `ACCOUNT_NOT_FOUND`).
  - `409 Conflict`: Mục tiêu không còn ở trạng thái `active` (`GOAL_NOT_ACTIVE`).
  - `422 Unprocessable Content`:
    - `GOAL_OVER_TARGET`: Số tiền góp vượt quá số tiền còn thiếu của mục tiêu (`BR-G04`).
    - `INSUFFICIENT_FUNDS`: Số dư ví không đủ để trích tiền (`BR-G05`, `BR-A02`).
    - `CURRENCY_MISMATCH`: Tiền tệ của ví không khớp với tiền tệ mặc định của người dùng (`BR-G03`).
    - `ACCOUNT_ARCHIVED`: Ví nguồn đã bị lưu trữ/khóa.

---

### 5.7. QUY TẮC KHÓA GIAO DỊCH NGUỒN TRÍCH QUỸ (SOURCE LOCKING RULES)

Theo đặc tả nghiệp vụ **BR-G07** và **BR-T10**:
Mọi giao dịch chi tiêu được hệ thống tự động sinh ra phục vụ việc góp tiền tiết kiệm đều mang thuộc tính `source = 'goal'`.

* **Chặn sửa giao dịch (`PUT/PATCH /api/v1/transactions/{id}`)**: Bị từ chối ngay lập tức với mã lỗi `409 TX_LOCKED_BY_SOURCE`.
* **Chặn xóa giao dịch (`DELETE /api/v1/transactions/{id}`)**: Bị từ chối ngay lập tức với mã lỗi `409 TX_LOCKED_BY_SOURCE`.
* **Cơ chế bảo vệ 2 lớp (Defense in Depth)**:
  1. *Tầng Service (`TransactionService`)*: Kiểm tra trường `transaction.source in ('goal', 'loan')` trước khi thực hiện logic sửa/xóa.
  2. *Tầng Database (`PostgreSQL Trigger trg_tx_lock_linked`)*: Kích hoạt `BEFORE UPDATE OR DELETE ON transactions`. Nếu `OLD.source IN ('goal', 'loan')`, trigger phát tín hiệu `RAISE EXCEPTION 'TX_LOCKED_BY_SOURCE'` ngăn chặn trực tiếp từ tầng DB kể cả khi thao tác qua SQL raw.

---

### 5.8. XỬ LÝ TRANH CHẤP ĐA LUỒNG & TÍNH IDEMPOTENT (CONCURRENCY & IDEMPOTENCY)

Module H đã được kiểm chứng và vượt qua bài kiểm thử tranh chấp đồng thời **Kịch bản C5** bằng `threading.Barrier(N)`:

1. **Tuần tự hóa Critical Section (Serialized Execution)**:
   - Khi có $N$ luồng đồng thời gửi yêu cầu góp tiền vào cùng một mục tiêu, thao tác `SELECT ... FOR UPDATE` trên bảng `savings_goals` sẽ thiết lập khóa hàng (row-level exclusive lock) tại PostgreSQL.
   - Các luồng sau bắt buộc phải xếp hàng chờ cho đến khi luồng hiện tại commit/rollback xong.
   - Khi tới lượt, luồng tiếp theo sẽ đọc được giá trị `current_amount` và `status` mới nhất đã commit của luồng trước.
   - Nhờ đó, loại bỏ hoàn toàn hiện tượng **Lost Update** (mất mát tiền nạp) và chặn chính xác các luồng vượt quá hạn mức với lỗi `422 GOAL_OVER_TARGET`.

2. **Chống Deadlock (Lock Ordering)**:
   - Trật tự khóa tài nguyên trong toàn bộ hệ thống luôn tuân thủ nguyên tắc: **Khóa `SavingsGoal` trước $\rightarrow$ Khóa `Account` sau**.
   - Không bao giờ xảy ra tình trạng luồng 1 giữ Goal đòi Account trong khi luồng 2 giữ Account đòi Goal $\rightarrow$ Ngăn ngừa triệt để lỗi Deadlock `40P01`.

3. **Tính Idempotent của Thông báo đạt mục tiêu (`BR-G06`)**:
   - Khi nhiều luồng cùng nạp và luồng đạt đích kích hoạt thông báo chúc mừng, thông báo được gắn khóa định danh bất biến:
     $$\text{idempotency\_key} = \text{"goal\_achieved:\{goal\_id\}"}$$
   - Trước khi chèn thông báo, hệ thống kiểm tra khóa này trong bảng `notifications`. Nếu đã tồn tại, bỏ qua thao tác chèn $\rightarrow$ Bảo đảm chỉ có **duy nhất 1 thông báo** được phát đi, không làm phiền người dùng.


---

# 6. MODULE QUẢN TRỊ HỆ THỐNG (ADMINISTRATION & RBAC)

Module Quản trị cung cấp bộ API dành riêng cho tài khoản có vai trò `admin` dưới tiền tố `/api/v1/admin`. Toàn bộ endpoint trong module này đều được bảo vệ tự động ở tầng Router bởi dependency `require_role("admin")` và tự động gắn header `Cache-Control: no-store`.

---

### 6.1. CƠ CHẾ PHÂN QUYỀN & BOOTSTRAP ADMIN

- **Xác thực & Phân quyền 2 lớp (realtime DB check)**:
  1. `get_current_user`: Xác thực JWT Bearer token (`sub` + `sid`), đối chiếu trực tiếp `users.status = 'active'` và `user_sessions.revoked_at IS NULL` trong DB, đồng thời nạp mới nhất `user.roles`. Thiếu token hoặc phiên không hợp lệ trả `401 Unauthorized`.
  2. `require_role("admin")`: Kiểm tra `"admin"` có trong `user.roles` hiện tại hay không. Người dùng thường (`["user"]`) nhận ngay `403 Forbidden` (`"Insufficient permissions"`).
- **Bootstrap tài khoản Admin đầu tiên (CLI)**:
  - API đăng ký công khai (`/auth/register`, `/auth/google`) chỉ cấp role `user`.
  - Tạo hoặc nâng quyền Admin đầu tiên từ thư mục `backend/`:
    ```bash
    python -m scripts.manage_admin list
    python -m scripts.manage_admin promote --email admin@example.com
    python -m scripts.manage_admin create --email admin@example.com --username superadmin
    python -m scripts.manage_admin demote --email other@example.com
    ```

---

### 6.2. TỔNG QUAN HỆ THỐNG (ADMIN OVERVIEW)

- **API Endpoint**: `GET /api/v1/admin/overview`
- **Authentication**: `Bearer Token (role: admin)`
- **Mô tả**: Trả về thống kê tổng hợp toàn hệ thống (không đọc chi tiết giao dịch cá nhân của từng người dùng):
  - `users`: `total`, `active`, `locked`, `admins`, `new_last_7_days`, `new_last_30_days`.
  - `resources`: tổng số `accounts`, `transactions`, `budgets`, `savings_goals`, `import_batches`.
  - `security_last_24h`: số lượt `failed_logins` (`LOGIN_FAILED`) và `temp_lockouts` (`ACCOUNT_TEMP_LOCKED`) trong 24 giờ gần nhất.

---

### 6.3. QUẢN LÝ NGƯỜI DÙNG & PHIÊN ĐĂNG NHẬP (USER & SESSION MANAGEMENT)

- **GET `/api/v1/admin/users`**: Liệt kê danh sách người dùng có phân trang.
  - Query params: `q` (tìm theo email/username/full_name), `status` (`active` | `locked`), `role` (`user` | `admin`), `offset` (mặc định `0`), `limit` (`1..100`, mặc định `20`).
  - Response: `{ total, offset, limit, items }`.
- **GET `/api/v1/admin/users/{user_id}`**: Lấy chi tiết hồ sơ 1 người dùng kèm `oauth_providers` và thống kê tài nguyên `resources` (`active_sessions`, `accounts`, `transactions`, `budgets`, `savings_goals`, `import_batches`). Trả `404` nếu không tồn tại.
- **PATCH `/api/v1/admin/users/{user_id}/status`**: Khóa (`locked`) hoặc Mở khóa (`active`) tài khoản.
  - Request Body: `{ "status": "locked", "reason": "Tài khoản có dấu hiệu bất thường" }` (`reason` tùy chọn, tối đa 255 ký tự).
  - Guardrails & Luồng xử lý:
    - Chặn Admin tự thay đổi trạng thái chính mình (`409 Conflict`).
    - Chặn khóa Admin đang `active` cuối cùng của hệ thống (`409 Conflict`).
    - Khi chuyển sang `locked`, tự động thu hồi toàn bộ phiên trong `user_sessions` (vô hiệu hóa tức thời 0 giây) và trả về `revoked_sessions`.
    - Ghi vết `ADMIN_USER_STATUS_UPDATED` vào `audit_logs`.
- **PUT `/api/v1/admin/users/{user_id}/roles`**: Cấp hoặc gỡ vai trò `admin`.
  - Request Body: `{ "roles": ["user", "admin"] }` hoặc `{ "roles": ["user"] }` (bắt buộc luôn chứa `"user"`).
  - Guardrails & Luồng xử lý:
    - Chặn Admin tự gỡ quyền `admin` của chính mình (`409 Conflict`).
    - Chặn hạ quyền Admin đang `active` cuối cùng (`409 Conflict`).
    - Khi gỡ quyền `admin`, tự động thu hồi toàn bộ phiên đăng nhập của tài khoản đích để đồng bộ JWT claim và ghi vết `ADMIN_USER_ROLES_UPDATED` vào `audit_logs`.
- **POST `/api/v1/admin/users/{user_id}/revoke-sessions`**: Đăng xuất cưỡng bức toàn bộ thiết bị của user (nếu Admin gọi cho chính mình sẽ giữ lại phiên hiện tại `current_session_id`). Ghi vết `ADMIN_SESSIONS_REVOKED`.

---

### 6.4. QUẢN LÝ DANH MỤC MẶC ĐỊNH HỆ THỐNG (SYSTEM CATEGORIES)

Quản trị các danh mục và danh mục con dùng chung toàn hệ thống (`user_id IS NULL`):

- **GET `/api/v1/admin/categories`**: Liệt kê danh mục mặc định hệ thống kèm `subcategories`. Query params: `kind` (`income` | `expense`), `include_inactive` (mặc định `true`).
- **POST `/api/v1/admin/categories`** (`201 Created`): Tạo danh mục hệ thống mới (`code`, `name`, `kind`, `icon`, `is_active`). `code` tự động chuẩn hóa chữ thường theo regex `^[a-z0-9_]+$`; trả `409 Conflict` nếu trùng `(code, kind)`. Ghi `ADMIN_CATEGORY_CREATED`.
- **PATCH `/api/v1/admin/categories/{category_id}`**: Sửa `name`, `icon` (có thể gửi `null` để xóa icon), hoặc bật/tắt `is_active`.
  - Chỉ áp dụng cho danh mục hệ thống (`user_id IS NULL`); trả `404` nếu không tồn tại hoặc là danh mục cá nhân của user.
  - **Bảo vệ danh mục lõi**: Không cho phép tắt (`is_active: false`) danh mục `SAVING` đang được Module H (Savings Goals) sử dụng (`409 Conflict`).
  - Ghi `ADMIN_CATEGORY_UPDATED`.
- **POST `/api/v1/admin/categories/{category_id}/subcategories`** (`201 Created`): Tạo danh mục con hệ thống (`name`, `is_active`). Chống trùng tên không phân biệt hoa thường (`409`). Ghi `ADMIN_SUBCATEGORY_CREATED`.
- **PATCH `/api/v1/admin/categories/{category_id}/subcategories/{subcategory_id}`**: Sửa `name` / `is_active` của danh mục con hệ thống. Ghi `ADMIN_SUBCATEGORY_UPDATED`.

---

### 6.5. TRA CỨU NHẬT KÝ KIỂM TOÁN (AUDIT LOGS)

- **API Endpoint**: `GET /api/v1/admin/audit-logs`
- **Query params**:
  - `action`: Lọc chính xác theo mã hành động (VD: `LOGIN_FAILED`, `ADMIN_USER_STATUS_UPDATED`...).
  - `entity_type`: Lọc theo loại đối tượng (`user_auth`, `user`, `transaction_category`...).
  - `actor_id`: Lọc theo UUID người thực hiện.
  - `q`: Tìm kiếm mờ theo email/username của actor, `entity_id` hoặc `action`.
  - `from_dt` / `to_dt`: Khoảng thời gian ISO 8601 (`from_dt > to_dt` trả `422 Unprocessable Entity`).
  - `offset` (`>= 0`, mặc định `0`), `limit` (`1..200`, mặc định `50`).
- **Response (`200 OK`)**: `{ total, offset, limit, items }` (mỗi mục kèm `actor_email`, `actor_username`, `changes`, `ip_address`, `created_at`, sắp xếp mới nhất trước).
