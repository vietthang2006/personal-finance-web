# Tổng quan Kiến trúc & Tính năng Frontend — Personal Finance Web

> Tài liệu này mô tả toàn diện hiện trạng thư mục `frontend/`: công nghệ sử dụng, kiến trúc phân tầng, hệ thống giao diện dùng chung và chi tiết nghiệp vụ của tất cả các phân hệ đã triển khai.
> Quy tắc viết code và tổ chức thư mục đi kèm xem tại `frontend/docs/FRONTEND_RULES.md`.

---

## 1. Công nghệ & Hạ tầng kỹ thuật

| Thành phần | Công nghệ / Phiên bản | Vai trò trong dự án |
|---|---|---|
| UI Runtime | **React 19** + **Vite 8** | Xây dựng SPA tốc độ cao, cấu hình alias `@/` trỏ về `src/` và proxy `/api` sang Backend FastAPI (`http://localhost:8000`). |
| Điều hướng | **React Router DOM v7** (`createBrowserRouter`) | Quản lý định tuyến tập trung, bảo vệ route theo trạng thái đăng nhập và vai trò (`role`). |
| Server State | **TanStack React Query v5** | Quản lý bộ nhớ đệm (cache), đồng bộ dữ liệu nền, tự động làm mới liên phân hệ (`invalidateQueries`) sau mỗi thao tác ghi. |
| Styling & Tokens | **Tailwind CSS v4** (`@tailwindcss/vite`) | Cấu hình CSS-first qua `@theme` tại một file duy nhất `src/shared/styles/index.css` (nền sáng tối giản, ép `tabular-nums` cho số liệu tài chính). |
| HTTP Client | `fetch` bọc trong `src/shared/api/client.js` | Tự động đính kèm `Bearer <access_token>`, làm mới token (`refresh_token`) chống xung đột đa tab khi gặp `401`, chuẩn hóa lỗi về `ApiError`. |
| Giả lập API | **MSW v3** (`src/mocks/`) | Hỗ trợ chạy giả lập luồng xác thực ở môi trường dev khi bật `VITE_USE_MOCK=true`. |

---

## 2. Kiến trúc thư mục & Chiều phụ thuộc

Dự án tuân thủ nghiêm ngặt kiến trúc **Feature-Sliced 3 tầng** với chiều phụ thuộc một chiều:

```text
app  ──►  features  ──►  shared
```

```text
frontend/src/
├── main.jsx                       # Điểm khởi chạy ứng dụng, nạp CSS toàn cục & MSW (nếu bật)
├── index.css                      # Điểm neo CSS đồng bộ về shared/styles/index.css
├── app/                           # Tầng lắp ráp toàn ứng dụng
│   ├── App.jsx                    # Kết nối Providers và RouterProvider
│   ├── providers.jsx              # Bọc QueryClientProvider và AuthProvider
│   ├── router.jsx                 # Khai báo toàn bộ cây định tuyến của ứng dụng
│   ├── navigation.js              # Danh mục thanh điều hướng chính
│   └── layouts/
│       ├── AppLayout.jsx          # Khung giao diện cho người dùng đã đăng nhập (Header, Menu, Avatar, Mobile Drawer)
│       └── AuthLayout.jsx         # Khung giao diện tối giản cho các trang xác thực
├── features/                      # Tầng nghiệp vụ (mỗi tính năng độc lập 1 thư mục)
│   ├── auth/                      # Đăng nhập, Đăng ký, Quên/Đặt lại mật khẩu, Route Guards
│   ├── profile/                   # Hồ sơ cá nhân, Tiền tệ mặc định, Đổi mật khẩu
│   ├── dashboard/                 # Bảng tổng quan tài chính cá nhân
│   ├── accounts/                  # Quản lý Ví/Tài khoản, Lịch sử số dư & Tỷ giá VCB
│   ├── transactions/              # Giao dịch Thu/Chi, Hóa đơn đính kèm, Chuyển khoản, Danh mục & Nhãn
│   ├── imports/                   # Nhập sao kê CSV/XLSX hàng loạt (Preview, Phân loại & Xác nhận)
│   ├── budgets/                   # Ngân sách theo chu kỳ, Hạn mức danh mục & Cảnh báo vượt trần
│   └── goals/                     # Mục tiêu tiết kiệm & Trích quỹ nguyên tử từ ví
└── shared/                        # Tầng hạ tầng dùng chung (không chứa logic nghiệp vụ)
    ├── api/client.js              # HTTP client duy nhất của toàn frontend
    ├── components/                # Button, Input, Select, Modal, Spinner, EmptyState, ErrorState, FormError, PlaceholderPage
    ├── hooks/useUrlFilters.js     # Đồng bộ bộ lọc và phân trang lên URL query string
    ├── lib/                       # formatMoney, formatDate, currencies, tokenStorage, validators
    └── styles/index.css           # Hệ thống Design Tokens nền sáng & cấu hình Tailwind CSS v4
```

---

## 3. Sơ đồ Định tuyến (Routing Map)

| Đường dẫn (URL) | Khung bố cục (Layout) | Bảo vệ (Guard) | Phân hệ / Trang hiển thị |
|---|---|---|---|
| `/` | — | `ProtectedRoute` | Tự động chuyển hướng sang `/dashboard` |
| `/login` | `AuthLayout` | `GuestRoute` | `features/auth` — Đăng nhập |
| `/register` | `AuthLayout` | `GuestRoute` | `features/auth` — Đăng ký tài khoản |
| `/forgot-password` | `AuthLayout` | Công khai | `features/auth` — Yêu cầu khôi phục mật khẩu |
| `/reset-password` | `AuthLayout` | Công khai | `features/auth` — Đặt lại mật khẩu bằng token |
| `/dashboard` | `AppLayout` | `ProtectedRoute` | `features/dashboard` — Tổng quan tài chính cá nhân |
| `/accounts` | `AppLayout` | `ProtectedRoute` | `features/accounts` — Quản lý Ví & Tỷ giá |
| `/transactions` | `AppLayout` | `ProtectedRoute` | `features/transactions` — Giao dịch, Chuyển khoản, Danh mục & Nhãn |
| `/imports` | `AppLayout` | `ProtectedRoute` | `features/imports` — Nhập sao kê ngân hàng |
| `/budgets` | `AppLayout` | `ProtectedRoute` | `features/budgets` — Ngân sách & Hạn mức chi tiêu |
| `/goals` | `AppLayout` | `ProtectedRoute` | `features/goals` — Mục tiêu tiết kiệm |
| `/profile` | `AppLayout` | `ProtectedRoute` | `features/profile` — Hồ sơ cá nhân & Đổi mật khẩu |
| `/admin` | `AppLayout` | `ProtectedRoute` + `RoleRoute("admin")` | `PlaceholderPage` — Khu vực Quản trị (đang chờ triển khai) |
| `*` | Độc lập | Công khai | `PlaceholderPage` — Trang 404 (Không tìm thấy trang) |

---

## 4. Hệ thống Design Tokens & Hạ tầng dùng chung (`shared/`)

### 4.1. Design Tokens Nền sáng (`shared/styles/index.css`)
- **Nền & Bề mặt (Minimalist Light Slate)**:
  - Nền trang (`--color-canvas`): `#f8fafc` (`slate-50` trắng ngà dịu mắt).
  - Bề mặt thẻ (`--color-surface`): `#ffffff` tách lớp bằng viền mảnh `--color-border: #e2e8f0` (`slate-200`) và đổ bóng nhẹ `--shadow-xs`.
- **Phân cấp chữ (Đạt chuẩn tương phản WCAG AA/AAA)**:
  - Chữ chính (`--color-ink-primary`): `#0f172a` (`17.85:1`), chữ phụ (`--color-ink-secondary`): `#475569` (`7.58:1`), chữ mờ (`--color-ink-muted`): `#64748b` (`4.55–4.76:1`).
- **Màu nhấn & Ngữ nghĩa tài chính**:
  - Accent chính (`--color-brand` / `--text-color-brand`): Xanh dương Indigo tinh tế (`#2952e3` cho nền nút / `#1d4ed8` cho chữ và trạng thái active).
  - Thu nhập (`income`: xanh lục `#047857`), Chi tiêu (`expense`: cam đất `#c2410c`), Chuyển khoản (`transfer`: xanh lam `#0369a1`), Cảnh báo (`warning`: `#b45309`), Nguy hiểm/Lỗi (`danger`: `#dc2626` / `#b91c1c`).
- **Chữ số đồng hàng (`tabular-nums`)**:
  - Khai báo bộ font `Inter` + `JetBrains Mono` và tự động bật `font-variant-numeric: tabular-nums lining-nums` trên toàn bộ bảng dữ liệu (`table td`, `th`, `tfoot`), ô nhập số và tiện ích `num-tabular` để các cột số tiền, ngày tháng và phần trăm luôn thẳng hàng dọc.

### 4.2. Tầng API, Định dạng & Thành phần UI dùng chung
- **`shared/api/client.js`**:
  - Quản lý gọi HTTP chuẩn REST (`api.get`, `api.post`, `api.patch`, `api.put`, `api.del`) và tải tệp nhị phân (`downloadBlob`).
  - **Cơ chế Refresh Token thông minh**: Khi nhiều request đồng thời gặp `401`, chỉ thực hiện **một** lời gọi `/auth/refresh` duy nhất và kiểm tra chéo `localStorage` để không đăng xuất nhầm khi người dùng mở nhiều tab.
  - Chuẩn hóa đủ 3 cấu trúc lỗi từ FastAPI/Pydantic/AppError về đối tượng `ApiError(status, code, message, details)`.
- **`shared/lib/` & `shared/hooks/`**:
  - `formatMoney.js`: Định dạng chuỗi decimal từ backend theo chuẩn `Intl.NumberFormat("vi-VN")` (ví dụ `"18500000.00"` → `18.500.000 ₫`), tuyệt đối không dùng số thực JS để tính toán nghiệp vụ.
  - `formatDate.js`: Xử lý ngày thuần `YYYY-MM-DD` an toàn múi giờ (`formatDate` → `DD/MM/YYYY`, `formatDateTime` → `HH:mm DD/MM/YYYY`, `toISODate`).
  - `useUrlFilters.js`: Đồng bộ bộ lọc và số trang trực tiếp lên URL query string để giữ nguyên trạng thái khi F5 hoặc chia sẻ liên kết.
- **`shared/components/`**:
  - Bộ nguyên tử giao diện thống nhất: `Button` (5 biến thể `primary`, `secondary`, `ghost`, `danger`, `danger-subtle`, khóa tự động khi `loading`), `Input`, `Select`, `Modal` (hỗ trợ phím `Escape`, backdrop mờ, `aria-modal`), `Spinner`, `EmptyState`, `ErrorState` và `FormError`.

---

## 5. Chi tiết các Tính năng Nghiệp vụ (`features/`)

### 5.1. Xác thực & Quản lý phiên (`features/auth`)
- **Chức năng**:
  - Đăng nhập (`/login`) bằng email + mật khẩu; kiểm tra dữ liệu đầu vào sớm phía client.
  - Đăng ký tài khoản mới (`/register`): sau khi tạo thành công, hệ thống tự động lưu cặp JWT và đưa thẳng người dùng vào ứng dụng.
  - Quên mật khẩu (`/forgot-password`) và Đặt lại mật khẩu qua token (`/reset-password`).
  - Khôi phục phiên tự động khi tải lại trang (`GET /users/me`); khi đăng xuất (`POST /auth/logout`) hoặc hết phiên hoàn toàn, hệ thống xóa sạch token và xóa toàn bộ cache của `QueryClient` để bảo vệ dữ liệu cá nhân.
- **Bảo vệ tuyến đường (Route Guards)**:
  - `GuestRoute`: Chuyển người đã đăng nhập về `/dashboard`.
  - `ProtectedRoute`: Chặn người chưa đăng nhập, lưu vị trí cũ và chuyển về `/login`.
  - `RoleRoute`: Kiểm tra mảng `user.roles` để giới hạn khu vực dành riêng cho quản trị viên.
- **Endpoints kết nối**: `POST /auth/login`, `POST /auth/register`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /users/me`.

---

### 5.2. Hồ sơ cá nhân (`features/profile`)
- **Đường dẫn**: `/profile`
- **Chức năng**:
  - Xem thông tin định danh (`email`, `username`).
  - Cập nhật **Họ tên hiển thị** (`full_name`) và **Đơn vị tiền tệ mặc định** (`default_currency` như `VND`, `USD`, `EUR`...) — cập nhật tức thời vào `AuthContext` để toàn bộ ứng dụng đổi đơn vị quy đổi.
  - Đổi mật khẩu đăng nhập (`ChangePasswordForm`) với kiểm tra mật khẩu hiện tại và độ mạnh mật khẩu mới.
- **Endpoints kết nối**: `PATCH /users/me`, `PUT /users/me/password`.

---

### 5.3. Bảng Tổng quan Tài chính (`features/dashboard`)
- **Đường dẫn**: `/dashboard`
- **Nguyên tắc kiến trúc**: Mỗi khối tự gọi hook riêng và xử lý độc lập 3 trạng thái **Đang tải (Skeleton khớp bố cục) / Lỗi (có nút Thử lại riêng) / Rỗng**, đảm bảo một API lỗi không làm sập toàn trang.
- **Các khu vực chức năng**:
  1. **Tiêu đề & Trạng thái đồng bộ (`DashboardHeader`)**: Hiển thị lời chào theo tên người dùng, thời điểm đồng bộ dữ liệu gần nhất, nút tắt **Ghi giao dịch** (`/transactions`) và thanh cảnh báo nổi bật nếu phát hiện lô sao kê đang ở trạng thái chờ duyệt (`staged`) kèm liên kết sang `/imports`.
  2. **Tóm tắt tài chính (`FinancialSummarySection`)**: Dải sổ cái 4 chỉ số KPI dùng `tabular-nums`:
     - *Tổng số dư ròng*: Cộng bằng số nguyên `BigInt` (`decimalMath.js`) trên các ví đang hoạt động, **tách bạch rõ Tài sản dương và Dư nợ thẻ tín dụng** (không biến nợ thẻ thành tài sản dương).
     - *Thu nhập trong tháng*, *Chi tiêu trong tháng* và *Chênh lệch thu – chi* (kèm nhãn trạng thái `Thặng dư` / `Chi vượt thu` / `Cân bằng`).
     - *An toàn đa tiền tệ*: Không bao giờ cộng gộp trực tiếp `USD` với `VND`; tự động hiển thị ghi chú giới hạn dữ liệu khi có ví ngoại tệ thiếu tỷ giá hoặc giao dịch ngoại tệ trong kỳ.
  3. **Giao dịch gần đây (`RecentTransactionsSection`)**: Hợp nhất song song 5 phát sinh mới nhất từ cả **Thu nhập**, **Chi tiêu** và **Chuyển khoản nội bộ**, phân biệt rõ bằng **icon + nhãn chữ + dấu tiền tệ** (không chỉ dựa vào màu sắc).
  4. **Ngân sách tháng này (`BudgetOverviewSection`)**: Tự động chọn kỳ ngân sách đang hiệu lực bao phủ ngày hiện tại, hiển thị thanh tiến độ tổng và danh sách từng danh mục kèm nhãn trạng thái chữ + icon: **“Ổn”**, **“Sắp chạm hạn mức”**, **“Đã vượt”**.
  5. **Mục tiêu tiết kiệm (`SavingsGoalsSection`)**: Hiển thị tối đa 4 mục tiêu ưu tiên theo trạng thái đang tích lũy và hạn hoàn thành gần nhất, kèm mức cần góp trung bình mỗi tháng.
  6. **Khoản thu/chi sắp tới (`UpcomingCashflowSection`)**: Nhắc ngày chốt sao kê và hạn thanh toán hàng tháng của các thẻ tín dụng đang có dư nợ thực tế; đồng thời hiển thị trạng thái **“Chưa có dữ liệu”** minh bạch cho phần giao dịch định kỳ & khoản vay (chờ backend bổ sung `/api/v1/recurring` và `/api/v1/loans`).

---

### 5.4. Quản lý Ví, Tài khoản & Tỷ giá (`features/accounts`)
- **Đường dẫn**: `/accounts` (đồng bộ bộ lọc `?kind=...&archived=...` trên URL)
- **Chức năng**:
  - **Tổng hợp tài sản (`AccountSummaryCards`)**: Hiển thị *Tài sản ròng*, *Tổng tài sản dương* và *Tổng dư nợ thẻ* quy đổi về tiền tệ mặc định; cảnh báo các ví ngoại tệ chưa có tỷ giá và cho phép bấm **Đồng bộ tỷ giá VCB** ngay tại chỗ.
  - **Quản lý 5 loại ví (`AccountCard`, `AccountFormModal`, `DeleteAccountModal`)**:
    - Hỗ trợ Tiền mặt (`cash`), Ngân hàng (`bank`), Ví điện tử (`e_wallet`), Tiết kiệm (`savings`) và Thẻ tín dụng (`credit_card` có ràng buộc hạn mức tín dụng `credit_limit`, ngày sao kê `billing_day` và ngày đến hạn `due_day`).
    - Cho phép tạo mới, chỉnh sửa, xóa, hoặc **Lưu trữ / Khôi phục** (`archive` / `unarchive`) ví cũ mà không làm mất lịch sử giao dịch.
  - **Lịch sử số dư & Snapshot (`AccountHistoryModal`)**: Lọc lịch sử biến động số dư theo khoảng ngày và chủ động chụp điểm neo số dư hiện tại (`POST /accounts/{id}/snapshot`).
  - **Tra cứu & Đồng bộ tỷ giá (`ExchangeRateModal`)**: Tra cứu tỷ giá mua chuyển khoản mới nhất giữa các đồng tiền và kích hoạt đồng bộ dữ liệu tỷ giá từ Vietcombank.
- **Endpoints kết nối**: `GET/POST /accounts`, `GET/PATCH/DELETE /accounts/{id}`, `POST /accounts/{id}/archive`, `POST /accounts/{id}/unarchive`, `GET /accounts/{id}/history`, `POST /accounts/{id}/snapshot`, `GET /exchange-rates/latest`, `POST /exchange-rates/sync`.

---

### 5.5. Giao dịch, Chuyển khoản, Danh mục & Nhãn (`features/transactions`)
- **Đường dẫn**: `/transactions` — tổ chức thành **4 phân khu (Tabs)** đồng bộ qua query `?tab=...`:

1. **Tab Giao dịch Thu / Chi (`TransactionsPage` + Modals)**:
   - Bộ lọc đa chiều lưu trên URL: lọc theo Ví, Loại (`income`/`expense`), Danh mục, Từ ngày – Đến ngày và phân trang (`PAGE_SIZE = 20`).
   - Tạo mới và chỉnh sửa giao dịch (`TransactionFormModal`) gồm ví, loại, danh mục cha, danh mục con phụ thuộc, số tiền, ngày giao dịch, đối tác (`merchant`), mô tả và chọn nhiều nhãn (`tag_ids`).
   - Tự động khóa sửa/xóa đối với các giao dịch sinh tự động từ nghiệp vụ khác (`source === "goal"` hoặc `"loan"`) để bảo toàn tính toàn vẹn sổ cái.
   - **Chi tiết giao dịch & Hóa đơn đính kèm (`TransactionDetailModal`)**: Gắn/gỡ nhãn trực tiếp; tải lên tối đa **5 tệp đính kèm** mỗi giao dịch (`JPEG`, `PNG`, `PDF`, dung lượng `<= 10MB`), tải xuống tệp gốc và xóa đính kèm.
2. **Tab Chuyển khoản (`TransfersTab`, `TransferFormModal`, `TransferDetailModal`)**:
   - Chuyển tiền nội bộ giữa 2 ví hoặc thanh toán dư nợ thẻ tín dụng (`purpose`: `normal`, `card_payment`).
   - Hỗ trợ **chuyển khoản chéo ngoại tệ** (nhập `exchange_rate` / `to_amount`) và sinh khóa `idempotency_key` chống ghi trùng khi mạng chập chờn.
   - Tra cứu danh sách chuyển khoản theo ví nguồn, ví đích, khoảng ngày và xem chi tiết bút toán.
3. **Tab Danh mục (`CategoriesTab`)**:
   - Quản lý cây phân cấp 2 tầng: **Danh mục cha** (`Categories`) theo loại Thu/Chi và **Danh mục con** (`Subcategories`).
   - Hỗ trợ tạo mới, đổi tên trực tiếp tại dòng (inline rename) và bật/tắt trạng thái sử dụng (`is_active`).
4. **Tab Nhãn cá nhân (`TagsTab`)**:
   - Tạo, sửa tên, chọn màu hiển thị (`#RRGGBB`) và xóa các nhãn đánh dấu giao dịch xuyên danh mục (ví dụ: *Công tác*, *Gia đình*, *Khẩn cấp*).

- **Endpoints kết nối**:
  - Giao dịch: `GET/POST /transactions`, `GET/PATCH/DELETE /transactions/{id}`
  - Nhãn giao dịch: `GET/POST /transactions/{id}/tags`, `DELETE /transactions/{id}/tags/{tag_id}`
  - Đính kèm: `GET/POST /transactions/{id}/attachments`, `GET /transactions/{id}/attachments/{att_id}/download`, `DELETE /transactions/{id}/attachments/{att_id}`
  - Chuyển khoản: `GET/POST /transfers`, `GET /transfers/{id}`
  - Danh mục & Nhãn: `GET/POST /categories`, `PATCH /categories/{id}`, `GET/POST /categories/{id}/subcategories`, `PATCH /categories/{id}/subcategories/{sub_id}`, `GET/POST /tags`, `PATCH/DELETE /tags/{id}`.

---

### 5.6. Nhập sao kê ngân hàng hàng loạt (`features/imports`)
- **Đường dẫn**: `/imports`
- **Chức năng**:
  - Cung cấp nút **Tải tệp CSV mẫu** chuẩn UTF-8 BOM để người dùng đối chiếu cấu trúc cột (`transaction_date,kind,amount,merchant,description`).
  - Tải lên tệp sao kê `.csv` hoặc `.xlsx` (kiểm tra định dạng và giới hạn `<= 10MB` ngay trên trình duyệt) gắn với một ví đích để phân tích thử (`POST /imports/preview`).
  - Quản lý lịch sử các lô sao kê theo ví với 4 trạng thái: `Chờ duyệt (staged)`, `Đã ghi sổ (confirmed)`, `Hết hạn (expired)`, `Lỗi (failed)`.
  - **Duyệt & Ghi sổ lô sao kê (`ImportBatchReviewModal`)**:
    - Thống kê trực quan tổng số dòng, số dòng hợp lệ (`valid`), trùng lặp (`duplicate`) và lỗi định dạng (`invalid`).
    - Cho phép người dùng gán hoặc điều chỉnh danh mục Thu/Chi cho từng dòng hợp lệ trước khi bấm **Xác nhận ghi sổ** (`confirm`) hoặc **Hủy lô** (`cancel`).
    - Sau khi xác nhận thành công, hệ thống tự động làm mới cache của cả `imports`, `transactions`, `accounts` và `budgets`.
- **Endpoints kết nối**: `POST /imports/preview`, `GET /imports/batches`, `GET /imports/batches/{id}`, `POST /imports/batches/{id}/confirm`, `DELETE /imports/batches/{id}`.

---

### 5.7. Ngân sách & Cảnh báo chi tiêu (`features/budgets`)
- **Đường dẫn**: `/budgets`
- **Chức năng**:
  - Lọc danh sách ngân sách theo trạng thái (`Đang áp dụng`, `Đã lưu trữ`, `Tất cả`) lưu trên URL.
  - Tạo và cập nhật kỳ ngân sách (`BudgetFormModal`) theo 4 loại chu kỳ: **Theo tháng (`monthly`)**, **Theo quý (`quarterly`)**, **Theo năm (`yearly`)** và **Tùy chỉnh ngày (`custom`)** (tự động gợi ý ngày đầu kỳ – cuối kỳ), kèm phân bổ hạn mức ban đầu cho các danh mục chi tiêu.
  - Thẻ ngân sách (`BudgetCard`) hiển thị trực quan tỷ lệ thực chi / tổng hạn mức, số tiền còn lại và đếm số danh mục chạm ngưỡng cảnh báo hoặc vượt trần.
  - **Chi tiết Tiến độ & Lịch sử cảnh báo (`BudgetDetailModal`)**:
    - Thêm/sửa/gỡ hạn mức (`limit_amount`) và ngưỡng cảnh báo phần trăm (`warn_percent`, mặc định `80%`) cho từng danh mục ngay trong kỳ.
    - Theo dõi nhật ký các sự kiện cảnh báo (`BudgetAlertEvent`) do backend kích hoạt khi giao dịch làm vượt ngưỡng cảnh báo hoặc vượt trần hạn mức.
- **Endpoints kết nối**: `GET/POST /budgets`, `GET/PUT/DELETE /budgets/{id}`, `POST /budgets/{id}/categories`, `PUT/DELETE /budgets/{id}/categories/{cat_id}`, `GET /budgets/{id}/progress`, `GET /budgets/{id}/alerts`.

---

### 5.8. Mục tiêu tiết kiệm (`features/goals`)
- **Đường dẫn**: `/goals`
- **Chức năng**:
  - Lọc danh sách mục tiêu theo trạng thái: `Tất cả`, `Đang tích lũy (active)`, `Đã hoàn thành (achieved)`, `Đã hủy (cancelled)`.
  - Tạo mới, chỉnh sửa thông tin/hạn chót (`GoalFormModal`) và hủy mục tiêu đang chạy (`CancelGoalModal`).
  - Hiển thị đầy đủ các chỉ số động theo công thức F7 từ backend trên từng `GoalCard`: phần trăm hoàn thành (`progress_percent`), số tiền còn thiếu (`remaining`) và số tiền cần góp trung bình mỗi tháng (`monthly_needed`).
  - **Trích quỹ nguyên tử (`GoalContributeModal`)**: Cho phép trích tiền trực tiếp từ một ví đang hoạt động vào mục tiêu; sau khi thành công, tự động đồng bộ lại số dư ví, lịch sử giao dịch, ngân sách và trạng thái hoàn thành của mục tiêu.
  - **Lịch sử đóng góp (`GoalDetailModal`)**: Xem chi tiết toàn bộ các lần góp tiền kèm thời gian và mã giao dịch tham chiếu.
- **Endpoints kết nối**: `GET/POST /goals`, `GET/PATCH /goals/{id}`, `POST /goals/{id}/cancel`, `POST /goals/{id}/contributions`.

---

## 6. Trạng thái hoàn thiện & Lộ trình mở rộng tiếp theo

### Đã hoàn thiện trên Frontend:
- Khung ứng dụng, xác thực JWT + tự động làm mới phiên, phân quyền route.
- Hệ thống Design Tokens nền sáng tối giản (Tailwind CSS v4) và bộ Shared Components chuẩn A11y.
- 8 phân hệ cốt lõi: `auth`, `profile`, `dashboard`, `accounts` (kèm tỷ giá VCB), `transactions` (kèm đính kèm hóa đơn, chuyển khoản, danh mục 2 cấp, nhãn), `imports`, `budgets`, `goals`.

### Các phân hệ chờ kết nối ở giai đoạn tiếp theo (theo thiết kế tổng thể):
- **Giao dịch định kỳ (`features/recurring`)** & **Quản lý khoản vay (`features/loans`)**: Sẽ bổ sung khi backend mở các endpoint `/api/v1/recurring` và `/api/v1/loans` (đồng thời tự động lấp dữ liệu vào khối *Khoản thu/chi sắp tới* trên Dashboard).
- **Báo cáo & Dự báo (`features/reports`)**: Biểu đồ phân tích xu hướng thu chi, cơ cấu danh mục (`shared/components/charts/`) và dự báo chi tiêu.
- **Thông báo (`features/notifications`)**, **Hỗ trợ (`features/tickets`)**, **Trợ lý AI (`features/chat`)** và **Phân hệ Quản trị (`features/admin` tại `/admin`)**.
