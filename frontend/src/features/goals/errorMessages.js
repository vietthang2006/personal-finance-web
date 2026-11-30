import { getCurrentLang } from "@/shared/i18n/i18nContext";

const CODE_MESSAGES = {
  NETWORK_ERROR: {
    vi: "Không kết nối được máy chủ. Vui lòng thử lại.",
    en: "Could not connect to the server. Please try again.",
  },
  GOAL_NOT_FOUND: {
    vi: "Không tìm thấy mục tiêu tiết kiệm này.",
    en: "Savings goal not found.",
  },
  GOAL_NAME_TAKEN: {
    vi: "Tên mục tiêu tiết kiệm này đã tồn tại.",
    en: "A savings goal with this name already exists.",
  },
  INVALID_DEADLINE: {
    vi: "Hạn chót phải lớn hơn ngày hôm nay.",
    en: "Deadline must be after today.",
  },
  GOAL_NOT_ACTIVE: {
    vi: "Mục tiêu đã hoàn thành hoặc đã hủy nên không thể cập nhật hay góp thêm tiền.",
    en: "This goal is already achieved or cancelled and cannot be updated or funded.",
  },
  GOAL_OVER_TARGET: {
    vi: "Số tiền góp vượt quá phần còn thiếu của mục tiêu (hoặc hạn mức mới nhỏ hơn số tiền đã tích lũy).",
    en: "Contribution exceeds the remaining target (or the new target is less than the saved amount).",
  },
  INSUFFICIENT_FUNDS: {
    vi: "Số dư ví nguồn không đủ để trích quỹ cho mục tiêu tiết kiệm này.",
    en: "Insufficient funds in the source wallet for this goal contribution.",
  },
  CREDIT_LIMIT_EXCEEDED: {
    vi: "Giao dịch trích quỹ vượt quá hạn mức tín dụng cho phép.",
    en: "Contribution exceeds the allowed credit limit.",
  },
  CURRENCY_MISMATCH: {
    vi: "Đơn vị tiền tệ của ví không khớp với tiền tệ mặc định trong hồ sơ cá nhân.",
    en: "Wallet currency does not match your profile default currency.",
  },
  ACCOUNT_ARCHIVED: {
    vi: "Ví nguồn đã lưu trữ, không thể trích tiền.",
    en: "Source wallet is archived and cannot be used.",
  },
  ACCOUNT_NOT_FOUND: {
    vi: "Không tìm thấy ví nguồn đã chọn.",
    en: "Selected source wallet not found.",
  },
  TRY_AGAIN: {
    vi: "Hệ thống đang xử lý giao dịch đồng thời, vui lòng thử lại.",
    en: "Concurrent transaction detected. Please try again.",
  },
};

export function goalErrorMessage(err) {
  const isEn = getCurrentLang() === "en";
  if (!err) return isEn ? "Something went wrong" : "Có lỗi xảy ra";
  if (err.code && CODE_MESSAGES[err.code]) {
    return isEn ? CODE_MESSAGES[err.code].en : CODE_MESSAGES[err.code].vi;
  }
  if (err.status === 422 && err.details && typeof err.details === "object") {
    const firstMsg = Object.values(err.details)[0];
    if (typeof firstMsg === "string") return firstMsg;
  }
  return (
    err.message ||
    (isEn
      ? "Error processing savings goal."
      : "Có lỗi xảy ra khi xử lý mục tiêu tiết kiệm.")
  );
}
