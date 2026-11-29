const CODE_MESSAGES = {
  NETWORK_ERROR: "Không kết nối được máy chủ. Vui lòng thử lại.",
  ACCOUNT_NOT_FOUND: "Không tìm thấy ví đã chọn.",
  ACCOUNT_ARCHIVED: "Ví đã bị lưu trữ, không thể thực hiện giao dịch.",
  CATEGORY_NOT_FOUND: "Không tìm thấy danh mục.",
  CATEGORY_KIND_MISMATCH: "Danh mục không khớp với loại giao dịch (Thu/Chi).",
  SUBCATEGORY_MISMATCH:
    "Danh mục con không thuộc danh mục đã chọn hoặc không thuộc quyền sở hữu của bạn.",
  TAG_NOT_FOUND: "Có nhãn không tồn tại hoặc không thuộc quyền sở hữu của bạn.",
  TAG_NAME_TAKEN: "Tên nhãn này đã tồn tại.",
  TRANSACTION_DUPLICATE: "Giao dịch này đã tồn tại (trùng mã đối soát).",
  FUTURE_DATE: "Ngày giao dịch không được lớn hơn ngày hiện tại.",
  INSUFFICIENT_FUNDS: "Số dư ví không đủ để thực hiện giao dịch này.",
  CREDIT_LIMIT_EXCEEDED: "Giao dịch vượt quá hạn mức thẻ tín dụng.",
  TX_LOCKED_BY_SOURCE:
    "Giao dịch liên kết với Mục tiêu tiết kiệm hoặc Khoản vay nên không thể xóa trực tiếp hoặc sửa số tiền, ví, loại giao dịch.",
  SAME_ACCOUNT: "Ví nguồn và ví đích phải khác nhau.",
  RATE_UNAVAILABLE:
    "Chưa có tỷ giá quy đổi cho cặp tiền tệ này. Vui lòng nhập tỷ giá hoặc số tiền nhận thủ công.",
};

const MESSAGE_PATTERNS = [
  [
    /exceeds maximum limit of 10mb|payload too large/i,
    "Dung lượng tệp đính kèm vượt quá giới hạn cho phép (tối đa 10MB).",
  ],
  [
    /more than 5 attachments/i,
    "Mỗi giao dịch chỉ được đính kèm tối đa 5 tệp.",
  ],
  [
    /empty file/i,
    "Không thể tải lên tệp rỗng (0 byte).",
  ],
  [
    /file content does not match|mime type does not match/i,
    "Nội dung thực tế của tệp không khớp với phần mở rộng (.jpg, .jpeg, .png, .pdf). Vui lòng chọn tệp hợp lệ.",
  ],
  [
    /only jpg, jpeg, png, and pdf|unsupported attachment mime/i,
    "Định dạng tệp không hợp lệ. Chỉ chấp nhận tệp .jpg, .jpeg, .png hoặc .pdf.",
  ],
  [
    /invalid attachment storage path/i,
    "Tên hoặc đường dẫn tệp đính kèm không hợp lệ.",
  ],
  [
    /system subcategories are read-only/i,
    "Danh mục con mặc định của hệ thống không thể chỉnh sửa hoặc ẩn.",
  ],
  [
    /system categories cannot be modified|system categories are read-only/i,
    "Danh mục mặc định của hệ thống không thể sửa tên hoặc ẩn (bạn vẫn có thể thêm danh mục con của riêng mình).",
  ],
  [
    /subcategory.*not found|subcategory does not belong/i,
    "Danh mục con không tồn tại hoặc không thuộc quyền sở hữu của bạn.",
  ],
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
  [/attachment.*not found/i, "Không tìm thấy tệp đính kèm."],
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

  if (err.status === 403) {
    return "Bạn không có quyền chỉnh sửa mục mặc định của hệ thống.";
  }
  if (err.status === 413) {
    return "Dung lượng tệp đính kèm vượt quá giới hạn cho phép (tối đa 10MB).";
  }
  if (err.status === 415) {
    return "Định dạng tệp không được hỗ trợ. Chỉ chấp nhận .jpg, .jpeg, .png hoặc .pdf.";
  }
  if (err.status === 422) {
    if (err.details && typeof err.details === "object") {
      const firstMsg = Object.values(err.details)[0];
      if (typeof firstMsg === "string") {
        return translateRawMessage(firstMsg) || firstMsg;
      }
    }
    if (err.message && err.message !== "Dữ liệu không hợp lệ") {
      return err.message;
    }
    return "Dữ liệu hoặc định dạng tệp không hợp lệ. Vui lòng kiểm tra lại.";
  }
  return err.message || "Có lỗi xảy ra. Vui lòng thử lại.";
}
