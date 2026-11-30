import { getCurrentLang } from "@/shared/i18n/i18nContext";

const CODE_MESSAGES = {
  NETWORK_ERROR: {
    vi: "Không kết nối được máy chủ. Vui lòng thử lại.",
    en: "Could not connect to the server. Please try again.",
  },
  ACCOUNT_NOT_FOUND: {
    vi: "Không tìm thấy ví đã chọn.",
    en: "Selected wallet not found.",
  },
  ACCOUNT_ARCHIVED: {
    vi: "Ví đã bị lưu trữ, không thể thực hiện giao dịch.",
    en: "This wallet is archived and cannot be used for transactions.",
  },
  CATEGORY_NOT_FOUND: {
    vi: "Không tìm thấy danh mục.",
    en: "Category not found.",
  },
  CATEGORY_KIND_MISMATCH: {
    vi: "Danh mục không khớp với loại giao dịch (Thu/Chi).",
    en: "Category does not match the transaction type (Income/Expense).",
  },
  SUBCATEGORY_MISMATCH: {
    vi: "Danh mục con không thuộc danh mục đã chọn hoặc không thuộc quyền sở hữu của bạn.",
    en: "Subcategory does not belong to the selected category or your account.",
  },
  TAG_NOT_FOUND: {
    vi: "Có nhãn không tồn tại hoặc không thuộc quyền sở hữu của bạn.",
    en: "One or more tags do not exist or do not belong to you.",
  },
  TAG_NAME_TAKEN: {
    vi: "Tên nhãn này đã tồn tại.",
    en: "This tag name already exists.",
  },
  TRANSACTION_DUPLICATE: {
    vi: "Giao dịch này đã tồn tại (trùng mã đối soát).",
    en: "This transaction already exists (duplicate reference).",
  },
  FUTURE_DATE: {
    vi: "Ngày giao dịch không được lớn hơn ngày hiện tại.",
    en: "Transaction date cannot be in the future.",
  },
  INSUFFICIENT_FUNDS: {
    vi: "Số dư ví không đủ để thực hiện giao dịch này.",
    en: "Insufficient wallet balance for this transaction.",
  },
  CREDIT_LIMIT_EXCEEDED: {
    vi: "Giao dịch vượt quá hạn mức thẻ tín dụng.",
    en: "Transaction exceeds the credit card limit.",
  },
  TX_LOCKED_BY_SOURCE: {
    vi: "Giao dịch liên kết với Mục tiêu tiết kiệm hoặc Khoản vay nên không thể xóa trực tiếp hoặc sửa số tiền, ví, loại giao dịch.",
    en: "Transactions linked to a Savings Goal or Loan cannot be deleted or have their amount, wallet, or type modified directly.",
  },
  SAME_ACCOUNT: {
    vi: "Ví nguồn và ví đích phải khác nhau.",
    en: "Source and destination wallets must be different.",
  },
  RATE_UNAVAILABLE: {
    vi: "Chưa có tỷ giá quy đổi cho cặp tiền tệ này. Vui lòng nhập tỷ giá hoặc số tiền nhận thủ công.",
    en: "No exchange rate available for this currency pair. Please enter an exchange rate or received amount manually.",
  },
};

const MESSAGE_PATTERNS = [
  [
    /exceeds maximum limit of 10mb|payload too large/i,
    "Dung lượng tệp đính kèm vượt quá giới hạn cho phép (tối đa 10MB).",
    "Attachment file size exceeds the 10MB limit.",
  ],
  [
    /more than 5 attachments/i,
    "Mỗi giao dịch chỉ được đính kèm tối đa 5 tệp.",
    "Each transaction can have at most 5 attachments.",
  ],
  [
    /empty file/i,
    "Không thể tải lên tệp rỗng (0 byte).",
    "Cannot upload an empty file (0 bytes).",
  ],
  [
    /file content does not match|mime type does not match/i,
    "Nội dung thực tế của tệp không khớp với phần mở rộng (.jpg, .jpeg, .png, .pdf). Vui lòng chọn tệp hợp lệ.",
    "File content does not match its extension (.jpg, .jpeg, .png, .pdf). Please choose a valid file.",
  ],
  [
    /only jpg, jpeg, png, and pdf|unsupported attachment mime/i,
    "Định dạng tệp không hợp lệ. Chỉ chấp nhận tệp .jpg, .jpeg, .png hoặc .pdf.",
    "Unsupported file format. Only .jpg, .jpeg, .png, or .pdf files are accepted.",
  ],
  [
    /invalid attachment storage path/i,
    "Tên hoặc đường dẫn tệp đính kèm không hợp lệ.",
    "Invalid attachment filename or storage path.",
  ],
  [
    /system subcategories are read-only/i,
    "Danh mục con mặc định của hệ thống không thể chỉnh sửa hoặc ẩn.",
    "Default system subcategories cannot be edited or hidden.",
  ],
  [
    /system categories cannot be modified|system categories are read-only/i,
    "Danh mục mặc định của hệ thống không thể sửa tên hoặc ẩn (bạn vẫn có thể thêm danh mục con của riêng mình).",
    "Default system categories cannot be renamed or hidden (you can still add your own subcategories).",
  ],
  [
    /subcategory.*not found|subcategory does not belong/i,
    "Danh mục con không tồn tại hoặc không thuộc quyền sở hữu của bạn.",
    "Subcategory not found or does not belong to you.",
  ],
  [
    /insufficient funds|exceeds.*credit limit|available balance|leave account balance negative/i,
    "Số dư ví không đủ hoặc vượt quá hạn mức tín dụng cho phép.",
    "Insufficient wallet balance or credit limit exceeded.",
  ],
  [
    /requires to_amount or exchange_rate|exchange rate|rate unavailable|no rate/i,
    "Chuyển khoản ngoại tệ này chưa có tỷ giá tự động. Vui lòng nhập Tỷ giá quy đổi hoặc Số tiền thực nhận.",
    "No automatic exchange rate found for this cross-currency transfer. Please enter an exchange rate or received amount.",
  ],
  [
    /must be distinct|same account/i,
    "Ví nguồn và ví đích phải khác nhau.",
    "Source and destination wallets must be different.",
  ],
  [
    /archived/i,
    "Ví đã bị lưu trữ, không thể thực hiện giao dịch.",
    "Wallet is archived and cannot be used for transactions.",
  ],
  [
    /in the future/i,
    "Ngày giao dịch không được lớn hơn ngày hiện tại.",
    "Transaction date cannot be in the future.",
  ],
  [
    /category code already exists/i,
    "Mã code danh mục này đã tồn tại.",
    "This category code already exists.",
  ],
  [
    /subcategory name already exists/i,
    "Tên danh mục con này đã tồn tại trong danh mục cha.",
    "This subcategory name already exists in the parent category.",
  ],
  [
    /already exists|duplicate/i,
    "Dữ liệu này đã tồn tại.",
    "This record already exists.",
  ],
  [/account not found/i, "Không tìm thấy ví đã chọn.", "Selected wallet not found."],
  [/category not found/i, "Không tìm thấy danh mục.", "Category not found."],
  [/transaction not found/i, "Không tìm thấy giao dịch.", "Transaction not found."],
  [/transfer not found/i, "Không tìm thấy lệnh chuyển khoản.", "Transfer not found."],
  [/attachment.*not found/i, "Không tìm thấy tệp đính kèm.", "Attachment not found."],
];

function translateRawMessage(msg, isEn) {
  if (!msg || typeof msg !== "string") return null;
  for (const [pattern, vi, en] of MESSAGE_PATTERNS) {
    if (pattern.test(msg)) return isEn ? en : vi;
  }
  return null;
}

export function transactionErrorMessage(err) {
  const isEn = getCurrentLang() === "en";
  if (!err) return isEn ? "Something went wrong" : "Có lỗi xảy ra";
  if (err.code && CODE_MESSAGES[err.code]) {
    return isEn ? CODE_MESSAGES[err.code].en : CODE_MESSAGES[err.code].vi;
  }
  const translated = translateRawMessage(err.message, isEn);
  if (translated) return translated;

  if (err.status === 403) {
    return isEn
      ? "You do not have permission to edit default system items."
      : "Bạn không có quyền chỉnh sửa mục mặc định của hệ thống.";
  }
  if (err.status === 413) {
    return isEn
      ? "Attachment file size exceeds the 10MB limit."
      : "Dung lượng tệp đính kèm vượt quá giới hạn cho phép (tối đa 10MB).";
  }
  if (err.status === 415) {
    return isEn
      ? "Unsupported file format. Only .jpg, .jpeg, .png, or .pdf files are accepted."
      : "Định dạng tệp không được hỗ trợ. Chỉ chấp nhận .jpg, .jpeg, .png hoặc .pdf.";
  }
  if (err.status === 422) {
    if (err.details && typeof err.details === "object") {
      const firstMsg = Object.values(err.details)[0];
      if (typeof firstMsg === "string") {
        return translateRawMessage(firstMsg, isEn) || firstMsg;
      }
    }
    if (
      err.message &&
      err.message !== "Dữ liệu không hợp lệ" &&
      err.message !== "Invalid data"
    ) {
      return err.message;
    }
    return isEn
      ? "Invalid data or file format. Please check and try again."
      : "Dữ liệu hoặc định dạng tệp không hợp lệ. Vui lòng kiểm tra lại.";
  }
  return (
    err.message ||
    (isEn ? "Something went wrong. Please try again." : "Có lỗi xảy ra. Vui lòng thử lại.")
  );
}
