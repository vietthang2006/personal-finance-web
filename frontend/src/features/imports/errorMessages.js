const CODE_MESSAGES = {
  NETWORK_ERROR: "Không kết nối được máy chủ. Vui lòng thử lại.",
  FILE_ALREADY_IMPORTED:
    "Tệp sao kê này đã từng được ghi sổ vào ví đã chọn trước đó.",
  ACCOUNT_NOT_FOUND: "Không tìm thấy ví nhận sao kê.",
  INSUFFICIENT_FUNDS:
    "Tổng giao dịch chi trong lô vượt quá số dư ví hoặc hạn mức tín dụng.",
  CREDIT_LIMIT_EXCEEDED:
    "Tổng giao dịch trong lô vượt quá hạn mức thẻ tín dụng.",
};

const MESSAGE_PATTERNS = [
  [
    /already been imported/i,
    "Tệp sao kê này đã từng được ghi sổ vào ví đã chọn trước đó.",
  ],
  [
    /already been confirmed/i,
    "Lô sao kê này đã được xác nhận ghi sổ trước đó.",
  ],
  [
    /expired/i,
    "Lô sao kê nháp đã quá thời hạn 24 giờ. Vui lòng tải lại tệp mới.",
  ],
  [
    /no valid rows/i,
    "Lô sao kê không có dòng hợp lệ nào để ghi sổ.",
  ],
  [
    /exceed the account's balance or credit limit/i,
    "Tổng chi tiêu trong lô vượt quá số dư ví hoặc hạn mức tín dụng cho phép.",
  ],
  [
    /archived account/i,
    "Không thể nhập sao kê vào ví đã lưu trữ.",
  ],
  [
    /include transaction_date, kind, and amount/i,
    "Tệp phải có đủ 3 cột bắt buộc: transaction_date, kind, amount.",
  ],
  [
    /only csv and xlsx/i,
    "Hệ thống chỉ hỗ trợ tệp định dạng .csv hoặc .xlsx.",
  ],
  [
    /utf-8/i,
    "Tệp CSV phải được lưu ở bảng mã UTF-8.",
  ],
  [
    /empty|no transaction rows/i,
    "Tệp tải lên đang trống hoặc không có dòng dữ liệu nào.",
  ],
  [
    /invalid subcategory for row/i,
    "Danh mục con chưa hợp lệ với danh mục đã chọn. Vui lòng chọn đầy đủ Danh mục và Danh mục con.",
  ],
  [
    /invalid category for row/i,
    "Danh mục không khớp với loại thu/chi của dòng sao kê.",
  ],
];

export function importErrorMessage(err) {
  if (!err) return "Có lỗi xảy ra";
  if (err.code && CODE_MESSAGES[err.code]) {
    return CODE_MESSAGES[err.code];
  }
  const msg = err.message ?? "";
  for (const [pattern, vi] of MESSAGE_PATTERNS) {
    if (pattern.test(msg)) return vi;
  }
  if (err.status === 413) {
    return "Dung lượng tệp vượt quá giới hạn 10MB.";
  }
  return msg || "Có lỗi xảy ra khi xử lý sao kê.";
}
