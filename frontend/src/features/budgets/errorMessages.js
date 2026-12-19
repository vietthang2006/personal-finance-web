import { getCurrentLang } from "@/shared/i18n/i18nContext";

const CODE_MESSAGES = {
  NETWORK_ERROR: {
    vi: "Không kết nối được máy chủ. Vui lòng thử lại.",
    en: "Could not connect to the server. Please try again.",
  },
  BUDGET_NOT_FOUND: {
    vi: "Không tìm thấy kỳ ngân sách này.",
    en: "Budget period not found.",
  },
  BUDGET_OVERLAP: {
    vi: "Khoảng thời gian này bị chồng lấn với một kỳ ngân sách đang áp dụng khác.",
    en: "This date range overlaps with another active budget period.",
  },
  BUDGET_TOTAL_EXCEEDED: {
    vi: "Tổng hạn mức phân bổ cho các danh mục không được vượt quá tổng ngân sách kỳ.",
    en: "Total category allocations cannot exceed the total budget limit.",
  },
  BUDGET_CATEGORY_DUPLICATE: {
    vi: "Danh mục này đã được phân bổ trong kỳ ngân sách hiện tại.",
    en: "This category is already allocated in the current budget period.",
  },
};

const MESSAGE_PATTERNS = [
  [
    /cannot overlap|overlap/i,
    "Khoảng thời gian này bị chồng lấn với một kỳ ngân sách đang áp dụng khác.",
    "This date range overlaps with another active budget period.",
  ],
  [
    /exceeds budget total_limit|cannot exceed budget total_limit|less than current category allocations/i,
    "Tổng hạn mức các danh mục vượt quá tổng hạn mức của kỳ ngân sách.",
    "Total category allocations exceed the total budget limit.",
  ],
  [
    /already allocated|duplicate category_id/i,
    "Danh mục chi tiêu này đã được gán trong kỳ ngân sách.",
    "This expense category is already assigned to the budget period.",
  ],
  [
    /end_date must not be before start_date/i,
    "Ngày kết thúc không được nhỏ hơn ngày bắt đầu.",
    "End date must not be before start date.",
  ],
  [
    /not an expense category/i,
    "Chỉ được phân bổ ngân sách cho các danh mục loại Chi tiêu.",
    "Budgets can only be allocated to Expense categories.",
  ],
];

export function budgetErrorMessage(err) {
  const isEn = getCurrentLang() === "en";
  if (!err) return isEn ? "Something went wrong" : "Có lỗi xảy ra";
  if (err.code && CODE_MESSAGES[err.code]) {
    return isEn ? CODE_MESSAGES[err.code].en : CODE_MESSAGES[err.code].vi;
  }
  const msg = err.message ?? err.detail ?? "";
  for (const [pattern, vi, en] of MESSAGE_PATTERNS) {
    if (pattern.test(msg)) return isEn ? en : vi;
  }
  if (err.details && typeof err.details === "object") {
    const entries = Object.entries(err.details);
    if (entries.length > 0) {
      const [field, firstMsg] = entries[0];
      if (typeof firstMsg === "string" && firstMsg.trim()) {
        return field ? `${field}: ${firstMsg}` : firstMsg;
      }
    }
  }
  if (msg && msg !== "Có lỗi xảy ra" && msg !== "Something went wrong") {
    return msg;
  }
  if (err.status) {
    return isEn
      ? `Request failed (HTTP ${err.status}). Please check your input or server logs.`
      : `Không thể lưu thay đổi (HTTP ${err.status}). Vui lòng kiểm tra dữ liệu hoặc thử lại.`;
  }
  return msg || (isEn ? "Error processing budget." : "Có lỗi xảy ra khi xử lý ngân sách.");
}
