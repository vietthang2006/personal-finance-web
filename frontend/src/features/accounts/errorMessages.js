import { formatCooldownDuration } from "@/shared/hooks/useRateLimitCountdown";
import { getCurrentLang } from "@/shared/i18n/i18nContext";

const CODE_MESSAGES = {
  NETWORK_ERROR: [
    "Không kết nối được máy chủ. Vui lòng thử lại.",
    "Cannot connect to server. Please try again.",
  ],
  ACCOUNT_NOT_FOUND: [
    "Không tìm thấy tài khoản hoặc ví này.",
    "Account or wallet not found.",
  ],
  ACCOUNT_NAME_TAKEN: [
    "Tên ví này đã tồn tại. Vui lòng chọn tên khác.",
    "An account with this name already exists.",
  ],
  ACCOUNT_IMMUTABLE_FIELD: [
    "Ví đã có lịch sử giao dịch nên không thể sửa loại ví, tiền tệ hoặc số dư ban đầu.",
    "Cannot modify account type, currency, or opening balance because transaction history exists.",
  ],
  ACCOUNT_HAS_HISTORY: [
    "Ví đã có lịch sử giao dịch nên không thể xóa vĩnh viễn. Bạn có thể chuyển sang Lưu trữ.",
    "Cannot permanently delete an account with transaction history. You can archive it instead.",
  ],
  ACCOUNT_HAS_TRANSACTIONS: [
    "Ví đã có lịch sử giao dịch nên không thể thay đổi trường khóa hoặc xóa vĩnh viễn. Bạn có thể chuyển sang Lưu trữ.",
    "Cannot modify locked fields or delete an account with transactions. You can archive it instead.",
  ],
  ACCOUNT_ARCHIVED: ["Ví đã được lưu trữ.", "Account is archived."],
  UNSUPPORTED_CURRENCY: [
    "Mã tiền tệ này hiện chưa được hệ thống hỗ trợ.",
    "This currency is not supported.",
  ],
  MISSING_RATE: [
    "Chưa có tỷ giá quy đổi cho loại tiền tệ này.",
    "Exchange rate is not available for this currency.",
  ],
};

export function accountErrorMessage(err) {
  const isEn = getCurrentLang() === "en";
  if (!err) return isEn ? "An error occurred" : "Có lỗi xảy ra";
  if (err.code && CODE_MESSAGES[err.code]) {
    const pair = CODE_MESSAGES[err.code];
    return isEn ? pair[1] : pair[0];
  }
  if (err.status === 429) {
    if (Number.isFinite(err.retryAfter) && err.retryAfter > 0) {
      const dur = formatCooldownDuration(err.retryAfter);
      return isEn
        ? `Too many FX sync requests. Please try again in ${dur}.`
        : `Bạn đồng bộ tỷ giá quá nhanh. Vui lòng thử lại sau ${dur}.`;
    }
    return isEn
      ? "Too many FX sync requests. Please wait a few minutes and try again."
      : "Bạn đồng bộ tỷ giá quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.";
  }
  if (err.status === 403) {
    return isEn
      ? "You do not have permission to perform this action."
      : "Bạn không có quyền thực hiện thao tác này.";
  }
  if (err.status === 502) {
    return isEn
      ? "Could not reach Vietcombank FX gateway. Please try again later."
      : "Không kết nối được cổng tỷ giá Vietcombank. Vui lòng thử lại sau ít phút.";
  }
  if (err.status === 404 && /exchange rate/i.test(err.message ?? "")) {
    return isEn
      ? "Exchange rate not found for this currency pair."
      : "Chưa có dữ liệu tỷ giá cho cặp tiền tệ này trong hệ thống.";
  }
  if (err.status === 409) {
    if (/already exists/i.test(err.message ?? "")) {
      return isEn
        ? "An account with this name already exists."
        : "Tên ví này đã tồn tại. Vui lòng chọn tên khác.";
    }
    return err.message || (isEn ? "Account data conflict." : "Xung đột dữ liệu tài khoản.");
  }
  if (err.status === 422) {
    if (err.details && typeof err.details === "object") {
      const firstMsg = Object.values(err.details)[0];
      if (typeof firstMsg === "string") return firstMsg;
    }
    if (/credit_limit cannot be lower/i.test(err.message ?? "")) {
      return isEn
        ? "Credit limit cannot be lower than current card debt."
        : "Hạn mức tín dụng mới không được thấp hơn dư nợ hiện tại của thẻ.";
    }
    return err.message || (isEn ? "Invalid input data." : "Dữ liệu nhập không hợp lệ.");
  }
  return err.message || (isEn ? "An error occurred. Please try again." : "Có lỗi xảy ra. Vui lòng thử lại.");
}
