# Personal Finance Web

Hệ thống quản lý tài chính cá nhân xây dựng theo cấu trúc monorepo gồm **Backend API** (`backend/` — FastAPI, Pydantic v2, SQLAlchemy 2, PostgreSQL) và **Frontend SPA** (`frontend/` — React 19, Vite 8, TanStack Query 5, Tailwind CSS v4).

## 1. Khởi chạy Backend (`backend/`)

Yêu cầu Python 3.12+ và PostgreSQL 16+. Tạo database `personal_finance_db`, sao chép `backend/.env.example` thành `backend/.env` và cập nhật `SECRET_KEY`.

Môi trường ảo `.venv` và `requirements.txt` được đặt tại **thư mục gốc**:

```powershell
# 1. Tại thư mục gốc: tạo môi trường ảo & cài đặt thư viện
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# 2. Chuyển vào thư mục backend để chạy migration & khởi động API
cd backend
alembic upgrade head
uvicorn app.main:app --reload
```

- Swagger UI: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`

## 2. Khởi chạy Frontend (`frontend/`)

Mở một cửa sổ terminal mới từ thư mục gốc:

```powershell
cd frontend
npm install
npm run dev
```

Frontend chạy mặc định tại `http://localhost:5173` và tự động proxy `/api` sang `http://localhost:8000`.

## 3. Các nhóm API phiên bản 1 (`/api/v1`)

- **Xác thực & Hồ sơ**: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET|PATCH /users/me`, `PUT /users/me/password`
- **Ví & Tỷ giá (Module C)**: `GET|POST /accounts`, `GET|PATCH|DELETE /accounts/{id}`, `POST /accounts/{id}/archive`, `POST /accounts/{id}/unarchive`, `GET /accounts/{id}/history`, `POST /accounts/{id}/snapshot`, `GET /exchange-rates/latest`, `POST /exchange-rates/sync`
- **Giao dịch, Danh mục, Nhãn & Chuyển khoản (Module D)**: `GET|POST /categories`, `PATCH /categories/{id}`, `GET|POST /categories/{id}/subcategories`, `PATCH /categories/{id}/subcategories/{sub_id}`, `GET|POST /transactions`, `GET|PATCH|DELETE /transactions/{id}`, `GET|POST|DELETE /transactions/{id}/tags`, `GET|POST|DELETE /transactions/{id}/attachments`, `GET|POST /tags`, `PATCH|DELETE /tags/{id}`, `GET|POST /transfers`, `GET /transfers/{id}`
- **Import sao kê 2 pha (Module E)**: `POST /imports/preview`, `GET /imports/batches`, `GET|DELETE /imports/batches/{batch_id}`, `POST /imports/batches/{batch_id}/confirm`
- **Ngân sách & Cảnh báo (Module F)**: `GET|POST /budgets`, `GET|PUT|DELETE /budgets/{id}`, `POST|PUT|DELETE /budgets/{id}/categories`, `GET /budgets/{id}/progress`, `GET /budgets/{id}/alerts`
- **Mục tiêu tiết kiệm (Module H)**: `GET|POST /goals`, `GET|PATCH /goals/{id}`, `POST /goals/{id}/cancel`, `POST /goals/{id}/contributions`
