const CODE_MESSAGES = {
  NETWORK_ERROR: "Không kết nối được máy chủ. Vui lòng thử lại.",
  ACCOUNT_NOT_FOUND: "Không tìm thấy ví đã chọn.",
  ACCOUNT_ARCHIVED: "Ví đã bị lưu trữ, không thể thực hiện giao dịch.",
  CATEGORY_NOT_FOUND: "Không tìm thấy danh mục.",
  CATEGORY_KIND_MISMATCH: "Danh mục không khớp với loại giao dịch (Thu/Chi).",
  SUBCATEGORY_MISMATCH: "Danh mục con không thuộc danh mục đã chọn.",
  TAG_NOT_FOUND: "Có nhãn không tồn tại hoặc không thuộc quyền sở hữu của bạn.",
  TAG_NAME_TAKEN: "Tên nhãn này đã tồn tại.",
  TRANSACTION_DUPLICATE: "Giao dịch này đã tồn tại (trùng mã đối soát).",
  FUTURE_DATE: "Ngày giao dịch không được lớn hơn ngày hiện tại.",
  INSUFFICIENT_FUNDS: "Số dư ví không đủ để thực hiện giao dịch này.",
  CREDIT_LIMIT_EXCEEDED: "Giao dịch vượt quá hạn mức thẻ tín dụng.",
  TX_LOCKED_BY_SOURCE:
    "Giao dịch liên kết với Mục tiêu tiết kiệm hoặc Khoản vay nên không thể xóa trực tiếp hoặc sửa số tiền, ví, loại giao dịch.",
  SAME_ACCOUNT: "Ví nguồn và ví đích phải khác nhau.",
  RATE_UNAVAILABLE: "Chưa có tỷ giá quy đổi cho cặp tiền tệ này. Vui lòng nhập tỷ giá hoặc số tiền nhận thủ công.",
};

const MESSAGE_PATTERNS = [
  [
    /insufficient funds|exceeds.*credit limit|available balance|leave account balance negative/i,
    "Số dư ví không đủ hoặc vượt quá hạn mức tín dụng cho phép.",
  ],
  [
    /requires to_amount or exchange_rate|exchange rate|rate unavailable|no rate/i,
    "Chuyển khoản ngoại tệ này chưa có tỷ giá tự động. Vui lòng nhập Tỷ giá quy đổi hoặc Số tiền thực nhận.",
  ],
  [/must be distinct|same account/i, "Ví nguồn và ví đích phải khác nhau."],
  [/archived/i, "Ví đã bị lưu trữ, không thể thực hiện giao dịch."],
  [/in the future/i, "Ngày giao dịch không được lớn hơn ngày hiện tại."],
  [/category code already exists/i, "Mã code danh mục này đã tồn tại."],
  [/subcategory name already exists/i, "Tên danh mục con này đã tồn tại trong danh mục cha."],
  [/already exists|duplicate/i, "Dữ liệu này đã tồn tại."],
  [/account not found/i, "Không tìm thấy ví đã chọn."],
  [/category not found/i, "Không tìm thấy danh mục."],
  [/transaction not found/i, "Không tìm thấy giao dịch."],
  [/transfer not found/i, "Không tìm thấy lệnh chuyển khoản."],
  [
    /system categories cannot be modified|system categories are read-only/i,
    "Danh mục mặc định của hệ thống không thể sửa tên hoặc ẩn (bạn vẫn có thể thêm và sửa danh mục con).",
  ],
];

function translateRawMessage(msg) {
  if (!msg || typeof msg !== "string") return null;
  for (const [pattern, vi] of MESSAGE_PATTERNS) {
    if (pattern.test(msg)) return vi;
  }
  return null;
}

export function transactionErrorMessage(err) {
  if (!err) return "Có lỗi xảy ra";
  if (err.code && CODE_MESSAGES[err.code]) {
    return CODE_MESSAGES[err.code];
  }
  const translated = translateRawMessage(err.message);
  if (translated) return translated;

  if (err.status === 413) {
    return "Dung lượng tệp đính kèm vượt quá giới hạn cho phép (tối đa 10MB).";
  }
  if (err.status === 415) {
    return "Định dạng tệp không được hỗ trợ. Chỉ chấp nhận JPG, PNG hoặc PDF.";
  }
  if (err.status === 422) {
    if (err.details && typeof err.details === "object") {
      const firstMsg = Object.values(err.details)[0];
      if (typeof firstMsg === "string") {
        return translateRawMessage(firstMsg) || firstMsg;
      }
    }
    return "Dữ liệu nhập không hợp lệ. Vui lòng kiểm tra lại.";
  }
  return err.message || "Có lỗi xảy ra. Vui lòng thử lại.";
}
