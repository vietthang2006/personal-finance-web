import { getCurrentLang } from "@/shared/i18n/i18nContext";

const CODE_MESSAGES = {
  NETWORK_ERROR: {
    vi: "Không kết nối được máy chủ. Vui lòng thử lại.",
    en: "Could not connect to the server. Please try again.",
  },
  FILE_ALREADY_IMPORTED: {
    vi: "Tệp sao kê này đã từng được ghi sổ vào ví đã chọn trước đó.",
    en: "This statement file has already been imported into the selected wallet.",
  },
  ACCOUNT_NOT_FOUND: {
    vi: "Không tìm thấy ví nhận sao kê.",
    en: "Target wallet not found.",
  },
  INSUFFICIENT_FUNDS: {
    vi: "Tổng giao dịch chi trong lô vượt quá số dư ví hoặc hạn mức tín dụng.",
    en: "Total expenses in this batch exceed the wallet balance or credit limit.",
  },
  CREDIT_LIMIT_EXCEEDED: {
    vi: "Tổng giao dịch trong lô vượt quá hạn mức thẻ tín dụng.",
    en: "Total transactions in this batch exceed the credit card limit.",
  },
};

const MESSAGE_PATTERNS = [
  [
    /already been imported/i,
    "Tệp sao kê này đã từng được ghi sổ vào ví đã chọn trước đó.",
    "This statement file has already been imported into the selected wallet.",
  ],
  [
    /already been confirmed/i,
    "Lô sao kê này đã được xác nhận ghi sổ trước đó.",
    "This statement batch has already been confirmed.",
  ],
  [
    /expired/i,
    "Lô sao kê nháp đã quá thời hạn 24 giờ. Vui lòng tải lại tệp mới.",
    "This draft batch has expired after 24 hours. Please upload a new file.",
  ],
  [
    /no valid rows/i,
    "Lô sao kê không có dòng hợp lệ nào để ghi sổ.",
    "This batch has no valid rows to record.",
  ],
  [
    /exceed the account's balance or credit limit/i,
    "Tổng chi tiêu trong lô vượt quá số dư ví hoặc hạn mức tín dụng cho phép.",
    "Total expenses in this batch exceed the allowed wallet balance or credit limit.",
  ],
  [
    /archived account/i,
    "Không thể nhập sao kê vào ví đã lưu trữ.",
    "Cannot import statements into an archived wallet.",
  ],
  [
    /include transaction_date, kind, and amount/i,
    "Tệp phải có đủ 3 cột bắt buộc: transaction_date, kind, amount.",
    "File must include the 3 required columns: transaction_date, kind, amount.",
  ],
  [
    /only csv and xlsx/i,
    "Hệ thống chỉ hỗ trợ tệp định dạng .csv hoặc .xlsx.",
    "Only .csv and .xlsx file formats are supported.",
  ],
  [
    /utf-8/i,
    "Tệp CSV phải được lưu ở bảng mã UTF-8.",
    "CSV file must be saved with UTF-8 encoding.",
  ],
  [
    /empty|no transaction rows/i,
    "Tệp tải lên đang trống hoặc không có dòng dữ liệu nào.",
    "The uploaded file is empty or contains no transaction rows.",
  ],
  [
    /invalid subcategory for row/i,
    "Danh mục con chưa hợp lệ với danh mục đã chọn. Vui lòng chọn đầy đủ Danh mục và Danh mục con.",
    "Invalid subcategory for the selected category. Please choose both Category and Subcategory.",
  ],
  [
    /invalid category for row/i,
    "Danh mục không khớp với loại thu/chi của dòng sao kê.",
    "Category does not match the income/expense type of this row.",
  ],
];

export function importErrorMessage(err) {
  const isEn = getCurrentLang() === "en";
  if (!err) return isEn ? "Something went wrong" : "Có lỗi xảy ra";
  if (err.code && CODE_MESSAGES[err.code]) {
    return isEn ? CODE_MESSAGES[err.code].en : CODE_MESSAGES[err.code].vi;
  }
  const msg = err.message ?? "";
  for (const [pattern, vi, en] of MESSAGE_PATTERNS) {
    if (pattern.test(msg)) return isEn ? en : vi;
  }
  if (err.status === 413) {
    return isEn
      ? "File size exceeds the 10MB limit."
      : "Dung lượng tệp vượt quá giới hạn 10MB.";
  }
  return msg || (isEn ? "Error processing statement." : "Có lỗi xảy ra khi xử lý sao kê.");
}
