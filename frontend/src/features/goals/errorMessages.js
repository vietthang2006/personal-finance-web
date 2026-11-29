const CODE_MESSAGES = {
  NETWORK_ERROR: "Không kết nối được máy chủ. Vui lòng thử lại.",
  GOAL_NOT_FOUND: "Không tìm thấy mục tiêu tiết kiệm này.",
  GOAL_NAME_TAKEN: "Tên mục tiêu tiết kiệm này đã tồn tại.",
  INVALID_DEADLINE: "Hạn chót phải lớn hơn ngày hôm nay.",
  GOAL_NOT_ACTIVE:
    "Mục tiêu đã hoàn thành hoặc đã hủy nên không thể cập nhật hay góp thêm tiền.",
  GOAL_OVER_TARGET:
    "Số tiền góp vượt quá phần còn thiếu của mục tiêu (hoặc hạn mức mới nhỏ hơn số tiền đã tích lũy).",
  INSUFFICIENT_FUNDS:
    "Số dư ví nguồn không đủ để trích quỹ cho mục tiêu tiết kiệm này.",
  CREDIT_LIMIT_EXCEEDED:
    "Giao dịch trích quỹ vượt quá hạn mức tín dụng cho phép.",
  CURRENCY_MISMATCH:
    "Đơn vị tiền tệ của ví không khớp với tiền tệ mặc định trong hồ sơ cá nhân.",
  ACCOUNT_ARCHIVED: "Ví nguồn đã lưu trữ, không thể trích tiền.",
  ACCOUNT_NOT_FOUND: "Không tìm thấy ví nguồn đã chọn.",
  TRY_AGAIN: "Hệ thống đang xử lý giao dịch đồng thời, vui lòng thử lại.",
};

export function goalErrorMessage(err) {
  if (!err) return "Có lỗi xảy ra";
  if (err.code && CODE_MESSAGES[err.code]) {
    return CODE_MESSAGES[err.code];
  }
  if (err.status === 422 && err.details && typeof err.details === "object") {
    const firstMsg = Object.values(err.details)[0];
    if (typeof firstMsg === "string") return firstMsg;
  }
  return err.message || "Có lỗi xảy ra khi xử lý mục tiêu tiết kiệm.";
}
