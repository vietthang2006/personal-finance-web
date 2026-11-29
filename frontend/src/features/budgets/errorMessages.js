const CODE_MESSAGES = {
  NETWORK_ERROR: "Không kết nối được máy chủ. Vui lòng thử lại.",
  BUDGET_NOT_FOUND: "Không tìm thấy kỳ ngân sách này.",
  BUDGET_OVERLAP:
    "Khoảng thời gian này bị chồng lấn với một kỳ ngân sách đang áp dụng khác.",
  BUDGET_TOTAL_EXCEEDED:
    "Tổng hạn mức phân bổ cho các danh mục không được vượt quá tổng ngân sách kỳ.",
  BUDGET_CATEGORY_DUPLICATE:
    "Danh mục này đã được phân bổ trong kỳ ngân sách hiện tại.",
};

const MESSAGE_PATTERNS = [
  [
    /cannot overlap|overlap/i,
    "Khoảng thời gian này bị chồng lấn với một kỳ ngân sách đang áp dụng khác.",
  ],
  [
    /exceeds budget total_limit|cannot exceed budget total_limit|less than current category allocations/i,
    "Tổng hạn mức các danh mục vượt quá tổng hạn mức của kỳ ngân sách.",
  ],
  [
    /already allocated|duplicate category_id/i,
    "Danh mục chi tiêu này đã được gán trong kỳ ngân sách.",
  ],
  [
    /end_date must not be before start_date/i,
    "Ngày kết thúc không được nhỏ hơn ngày bắt đầu.",
  ],
  [
    /not an expense category/i,
    "Chỉ được phân bổ ngân sách cho các danh mục loại Chi tiêu.",
  ],
];

export function budgetErrorMessage(err) {
  if (!err) return "Có lỗi xảy ra";
  if (err.code && CODE_MESSAGES[err.code]) {
    return CODE_MESSAGES[err.code];
  }
  const msg = err.message ?? "";
  for (const [pattern, vi] of MESSAGE_PATTERNS) {
    if (pattern.test(msg)) return vi;
  }
  if (err.status === 422 && err.details && typeof err.details === "object") {
    const firstMsg = Object.values(err.details)[0];
    if (typeof firstMsg === "string") return firstMsg;
  }
  return msg || "Có lỗi xảy ra khi xử lý ngân sách.";
}
