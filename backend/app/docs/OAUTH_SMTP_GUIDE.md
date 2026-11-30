# HƯỚNG DẪN TÍCH HỢP FRONTEND & MÔ TẢ KỸ THUẬT PR: GOOGLE OAUTH2 & GMAIL SMTP

Tài liệu này gồm 2 phần:
- **Phần 1**: Hướng dẫn sử dụng & danh sách yêu cầu tích hợp dành cho thành viên **Frontend**.
- **Phần 2**: Mô tả kỹ thuật đầy đủ cho **Google OAuth2** và **Gmail SMTP** (có thể copy trực tiếp làm **Pull Request Description**).

---

# PHẦN 1: HƯỚNG DẪN & YÊU CẦU TÍCH HỢP CHO FRONTEND

> [!IMPORTANT]
> Toàn bộ thay đổi trong đợt này chỉ nằm ở **Backend** (`backend/`), tương thích ngược 100% với các API đăng nhập/đăng ký cũ. Thành viên Frontend không cần sửa bất kỳ luồng lưu token hay refresh token nào hiện có trong `AuthProvider`.

## 1.1. Tóm tắt các thay đổi Backend liên quan đến Frontend

| Endpoint / Field | Thay đổi | Mục đích cho Frontend |
| :--- | :---: | :--- |
| `GET /api/v1/auth/providers` | **Mới** | Lấy trạng thái bật/tắt Google OAuth (`enabled`) và `client_id` động từ Backend — Frontend không cần hardcode hay tự cấu hình lệch `GOOGLE_CLIENT_ID`. |
| `POST /api/v1/auth/google` | **Mới** | Nhận `{ "id_token": "<credential>" }` từ Google Identity Services, trả về `TokenPair` (`access_token`, `refresh_token`, `token_type`) giống hệt `POST /api/v1/auth/login`. |
| `GET /api/v1/users/me` | **Bổ sung trường** | Trả thêm `has_password: boolean` (`true` với tài khoản thường, `false` với tài khoản chỉ đăng ký bằng Google và chưa đặt mật khẩu). |
| `POST /api/v1/auth/forgot-password` | **Bật SMTP thật** | Khi môi trường cấu hình `SMTP_ENABLED=true`, hệ thống gửi email HTML thật qua Gmail SMTP chứa link `{FRONTEND_BASE_URL}/reset-password?token=...`. |

---

## 1.2. Yêu cầu tích hợp chi tiết cho Frontend (Checklist)

### A. Tích hợp nút "Đăng nhập nhanh bằng Google" trên `LoginPage` & `RegisterPage`
1. **Kiểm tra cấu hình Provider khi mở trang**:
   - Gọi `GET /api/v1/auth/providers` (public, không cần Bearer token):
     ```json
     {
       "google": {
         "enabled": true,
         "client_id": "1234567890-xxxx.apps.googleusercontent.com"
       }
     }
     ```
   - Nếu `google.enabled === false` hoặc `client_id === null`: **Ẩn hoàn toàn** nút Google (giao diện đăng nhập thường vẫn hoạt động bình thường).
2. **Nạp Google Identity Services (GIS) & hiển thị nút Google**:
   - Nạp script chính chủ của Google: `https://accounts.google.com/gsi/client` (có thể nạp động trong component `GoogleSignInButton` hoặc thẻ `<script async defer>`).
   - Khởi tạo GIS với `client_id` lấy từ bước 1:
     ```javascript
     window.google.accounts.id.initialize({
       client_id: provider.client_id,
       callback: async (response) => {
         // response.credential chính là Google ID Token (JWT RS256)
         const tokens = await api.post(
           "/auth/google",
           { id_token: response.credential },
           { skipAuth: true }
         );
         // Tái sử dụng nguyên hàm startSession(tokens) hiện có trong AuthProvider
         await startSession(tokens);
       },
     });

     window.google.accounts.id.renderButton(buttonContainerRef.current, {
       theme: "outline",
       size: "large",
       width: "100%",
       text: "continue_with",
       locale: lang, // "vi" hoặc "en"
     });
     ```
   - *Lưu ý môi trường local*: Đảm bảo truy cập Frontend qua `http://localhost:5173` hoặc `http://127.0.0.1:5173` (đúng với danh sách *Authorized JavaScript origins* đã khai báo trên Google Cloud Console).
3. **Xử lý lỗi chuẩn cho `POST /api/v1/auth/google`**:
   - `401 Unauthorized`: Hiển thị thông báo *"Không thể xác thực tài khoản Google hoặc tài khoản đã bị khóa."*
   - `429 Too Many Requests`: Tái sử dụng `useRateLimitCountdown` / `RateLimitBanner` đọc header `Retry-After` (giới hạn `15 requests / 60 giây / IP`).
   - `503 Service Unavailable`: Hiển thị thông báo *"Đăng nhập bằng Google hiện tạm ngưng."*

### B. Cập nhật UX đổi mật khẩu trên `ProfilePage` theo trường `has_password`
- `GET /api/v1/users/me` hiện trả về thêm trường `has_password`:
  ```json
  {
    "id": "...",
    "email": "alice@gmail.com",
    "username": "alice",
    "full_name": "Alice Nguyen",
    "default_currency": "VND",
    "status": "active",
    "timezone": "Asia/Ho_Chi_Minh",
    "language": "vi",
    "has_password": false,
    "roles": ["user"]
  }
  ```
- **Yêu cầu giao diện `ChangePasswordForm`**:
  - Nếu `user.has_password === true`: Hiển thị form đổi mật khẩu (`old_password`, `new_password`) như hiện tại.
  - Nếu `user.has_password === false` (người dùng đăng ký 1 chạm bằng Google chưa từng tạo mật khẩu): Ẩn ô nhập "Mật khẩu cũ", hiển thị ghi chú *"Tài khoản đang đăng nhập bằng Google và chưa thiết lập mật khẩu"* kèm nút dẫn sang `/forgot-password` để thiết lập mật khẩu mới qua email nếu muốn.

### C. Kiểm tra luồng Quên mật khẩu & Đặt lại mật khẩu với Gmail SMTP
- Đảm bảo route `/reset-password` đọc đúng query param `?token=<raw_token>` từ liên kết trong email và gửi `POST /api/v1/auth/reset-password` với `{ token, new_password }`.
- Nhắc người dùng về thời gian chờ **120 giây (Cooldown)** giữa 2 lần yêu cầu gửi lại email khôi phục mật khẩu.

---

# PHẦN 2: MÔ TẢ KỸ THUẬT CHO PULL REQUEST (PR DESCRIPTION TEMPLATE)

> Bạn có thể copy toàn bộ khung bên dưới dán trực tiếp vào mục **Description** khi mở Pull Request trên GitHub.

---

## Summary
Triển khai phần Backend cho tính năng **Đăng nhập / Đăng ký nhanh bằng Google OAuth2 (Google Identity Services — ID Token Flow)** và hoàn thiện cấu hình tài liệu **Gmail SMTP** phục vụ gửi email khôi phục mật khẩu, cảnh báo bảo mật và sẵn sàng cho Notification Service ở giai đoạn tiếp theo.

> **Scope**: Chỉ thay đổi `backend/` (không chỉnh sửa `frontend/`). Tài liệu đặc tả API đầy đủ cho đội Frontend được cập nhật tại `backend/app/docs/API_ENDPOINT.md` (Mục 1.7) và `backend/app/docs/OAUTH_SMTP_GUIDE.md`.

## Technical Architecture

### 1. Google OAuth2 (Google Identity Services — ID Token Flow)
- **Database Migration (`0013_oauth_accounts`)**:
  - Tạo bảng `user_oauth_accounts` (`id`, `user_id` FK `ON DELETE CASCADE`, `provider`, `provider_user_id`, `provider_email`, `avatar_url`, `created_at`, `updated_at`) với ràng buộc `UNIQUE (provider, provider_user_id)` và `UNIQUE (user_id, provider)` — thiết kế mở rộng đa nhà cung cấp.
  - Chuyển cột `users.password_hash` thành `NULLABLE` để hỗ trợ người dùng OAuth-only mà không cần sinh mật khẩu giả; bổ sung thuộc tính `User.has_password` (exposed qua `UserRead`).
- **Xác thực Google ID Token (`GoogleOAuthService`)**:
  - Ưu tiên xác thực chữ ký **RS256** cục bộ qua `google-auth` nếu đã cài đặt, và tự động fallback an toàn sang endpoint chính thức `https://oauth2.googleapis.com/tokeninfo` qua `httpx` (TLS).
  - Kiểm tra chặt các claims bắt buộc: `iss IN ('accounts.google.com', 'https://accounts.google.com')`, `aud == GOOGLE_CLIENT_ID` (chống *Confused Deputy Attack*), `exp` (kèm `clock_skew = 10s`), `email_verified == True`, `sub` bất biến, và chỉ chấp nhận `avatar_url` sử dụng `https://`.
- **Luồng nghiệp vụ (`AuthService.login_with_google`)**:
  1. Tra cứu trước theo `(provider='google', provider_user_id=sub)` $\to$ đăng nhập (`LOGIN_GOOGLE_SUCCESS`) và đồng bộ `provider_email` / `avatar_url`.
  2. Nếu chưa liên kết nhưng trùng `email` đã có trong bảng `users` (và `email_verified == True`) $\to$ tự động liên kết tài khoản (`OAUTH_ACCOUNT_LINKED`).
  3. Nếu là người dùng hoàn toàn mới $\to$ tự động tạo `User` (`password_hash=None`, role mặc định `user`, `username` tự sinh theo whitelist regex `^[A-Za-z0-9_.-]+$` kèm xử lý chống trùng hậu tố hex) + tạo bản ghi `user_oauth_accounts` (`USER_REGISTERED_GOOGLE`).
  4. Tái sử dụng 100% hạ tầng **Session-Bound Dual JWT** (`access_token` gắn `sid` + `refresh_token` xoay vòng có Reuse Detection).
- **Bảo mật & Tương thích ngược**:
  - Chặn tuyệt đối tài khoản đang bị Admin khóa (`users.status != 'active'`) không thể dùng Google để vượt khóa.
  - Xử lý an toàn `password_hash is None` trong `AuthService.login` (chạy `DUMMY_PASSWORD_HASH` chống Timing Side-Channel Enumeration, không crash Bcrypt) và `UserService.change_password`.
  - Phòng thủ **SQL Injection 3 lớp**: SQLAlchemy 2 Parameterized Queries (`psycopg`), claims đọc từ token đã ký số RS256, và lọc whitelist regex cho `username`.
  - Rate Limit trên `POST /api/v1/auth/google` (`15 requests / 60s / IP`) và Feature Flag `GOOGLE_OAUTH_ENABLED` (trả `503` có kiểm soát khi tắt).

### 2. Gmail SMTP Configuration & Email Dispatch
- Tận dụng `EmailService` (`smtplib` + `ssl` + `EmailMessage`) hỗ trợ cả `STARTTLS` (cổng `587`) và `SMTP_SSL` (cổng `465`) với Gmail **App Password** 16 ký tự.
- Luồng gửi email chạy bất đồng bộ qua FastAPI `BackgroundTasks` (non-blocking), có `html.escape` chống HTML Injection, không bao giờ ghi raw reset token ra log, và có Cooldown `120s` trên mỗi tài khoản ở `/auth/forgot-password`.
- Cập nhật mẫu cấu hình & ghi chú hướng dẫn an toàn trong `backend/.env.example` (tuyệt đối không lưu secret thật trong git).

## API Changes
- `GET /api/v1/auth/providers` — Public endpoint trả về trạng thái `enabled` và `client_id` cho Google OAuth2.
- `POST /api/v1/auth/google` — Đổi Google ID Token lấy `TokenPair`.
- `GET /api/v1/users/me` — Bổ sung trường `has_password: bool` trong `UserRead`.

## Environment Variables (`backend/.env`)
```env
# Gmail SMTP (System Sender)
SMTP_ENABLED=true
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=<sender_gmail@gmail.com>
SMTP_PASSWORD=<16_char_gmail_app_password>
SMTP_FROM_EMAIL=<sender_gmail@gmail.com>
SMTP_FROM_NAME=Personal Finance
SMTP_USE_TLS=true

# Google OAuth2 (GIS ID Token Flow)
GOOGLE_OAUTH_ENABLED=true
GOOGLE_CLIENT_ID=<your_web_client_id>.apps.googleusercontent.com
GOOGLE_OAUTH_TIMEOUT_SECONDS=10
```

## Migration & Verification
1. Chạy migration mới:
   ```powershell
   cd backend
   alembic upgrade head
   ```
   - Kiểm tra `alembic heads`: duy nhất `0013_oauth_accounts (head)`.
2. Chạy kiểm thử tự động:
   ```powershell
   cd backend
   python -m unittest discover -s tests/identity -v
   ```
   - Kết quả: **32/32 tests PASSED** (bao gồm 13 test mới trong `test_google_oauth.py` phủ các kịch bản auto-register, returning login, auto-linking, unverified email, audience/issuer/expiry mismatch, Admin lock bypass prevention, OAuth-only password safety, username collision, SQL Injection defense và feature flag `503`, cùng toàn bộ test hồi quy `test_auth_security_hardening.py` và `test_password_reset_service.py`).
