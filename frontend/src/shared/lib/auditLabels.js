const ACTION_LABELS = {
  LOGIN_SUCCESS: { vi: "Đăng nhập thành công", en: "Login succeeded" },
  LOGIN_FAILED: { vi: "Đăng nhập thất bại", en: "Failed login" },
  ACCOUNT_TEMP_LOCKED: { vi: "Tạm khóa do sai mật khẩu", en: "Temporary password lockout" },
  LOGOUT: { vi: "Đăng xuất", en: "Logged out" },
  REGISTER: { vi: "Đăng ký tài khoản", en: "Account registered" },
  PASSWORD_CHANGED: { vi: "Đổi mật khẩu", en: "Password changed" },
  PASSWORD_RESET: { vi: "Đặt lại mật khẩu", en: "Password reset" },
  ADMIN_USER_STATUS_UPDATED: { vi: "Cập nhật trạng thái người dùng", en: "User status updated" },
  ADMIN_USER_LOCKED: { vi: "Khóa tài khoản người dùng", en: "User account locked" },
  ADMIN_USER_UNLOCKED: { vi: "Mở khóa tài khoản", en: "User account unlocked" },
  ADMIN_USER_ROLES_UPDATED: { vi: "Cập nhật phân quyền", en: "User roles updated" },
  ADMIN_USER_SESSIONS_REVOKED: { vi: "Thu hồi phiên đăng nhập", en: "User sessions revoked" },
  ADMIN_CATEGORY_CREATED: { vi: "Tạo danh mục hệ thống", en: "System category created" },
  ADMIN_CATEGORY_UPDATED: { vi: "Cập nhật danh mục hệ thống", en: "System category updated" },
  ADMIN_SUBCATEGORY_CREATED: { vi: "Tạo danh mục con", en: "Subcategory created" },
  ADMIN_SUBCATEGORY_UPDATED: { vi: "Cập nhật danh mục con", en: "Subcategory updated" },
};

const ENTITY_LABELS = {
  user: { vi: "Người dùng", en: "User" },
  account: { vi: "Ví & thẻ", en: "Account" },
  transaction: { vi: "Giao dịch", en: "Transaction" },
  transfer: { vi: "Chuyển khoản", en: "Transfer" },
  category: { vi: "Danh mục", en: "Category" },
  subcategory: { vi: "Danh mục con", en: "Subcategory" },
  budget: { vi: "Ngân sách", en: "Budget" },
  goal: { vi: "Mục tiêu", en: "Goal" },
  savings_goal: { vi: "Mục tiêu", en: "Goal" },
  import_batch: { vi: "Lô sao kê", en: "Import batch" },
  session: { vi: "Phiên đăng nhập", en: "Session" },
  auth: { vi: "Xác thực", en: "Authentication" },
};

function humanizeFallback(code) {
  const raw = String(code ?? "").trim();
  if (!raw) return "—";
  return raw
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export function formatAuditActionLabel(action, lang = "vi") {
  const key = String(action ?? "").trim().toUpperCase();
  const entry = ACTION_LABELS[key];
  if (entry) return lang === "en" ? entry.en : entry.vi;
  return humanizeFallback(action);
}

export function formatEntityTypeLabel(entityType, lang = "vi") {
  const key = String(entityType ?? "").trim().toLowerCase();
  const entry = ENTITY_LABELS[key];
  if (entry) return lang === "en" ? entry.en : entry.vi;
  return humanizeFallback(entityType);
}
