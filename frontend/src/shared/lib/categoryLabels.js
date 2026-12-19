import { getCurrentLang } from "@/shared/i18n/i18nContext";

const SYSTEM_CATEGORY_EN_BY_CODE = {
  FOOD: "Food & Dining",
  TRANSPORT: "Transportation",
  HOUSING: "Housing & Utilities",
  BILLS: "Bills & Utilities",
  SHOPPING: "Shopping",
  ENTERTAINMENT: "Entertainment",
  HEALTH: "Healthcare",
  EDUCATION: "Education",
  SAVING: "Savings",
  TRAVEL: "Travel",
  FAMILY: "Family",
  SALARY: "Salary",
  BONUS: "Bonus",
  INVESTMENT: "Investment",
  FREELANCE: "Freelance",
  GIFT: "Gifts",
  OTHER_EXPENSE: "Other Expense",
  OTHER_INCOME: "Other Income",
  OTHER: "Other",
};

const SYSTEM_CATEGORY_EN_BY_VI = {
  "ăn uống": "Food & Dining",
  "di chuyển": "Transportation",
  "đi lại": "Transportation",
  "nhà ở": "Housing",
  "hóa đơn": "Bills & Utilities",
  "hóa đơn & tiện ích": "Bills & Utilities",
  "mua sắm": "Shopping",
  "giải trí": "Entertainment",
  "sức khỏe": "Healthcare",
  "y tế": "Healthcare",
  "giáo dục": "Education",
  "học tập": "Education",
  "tiết kiệm": "Savings",
  "du lịch": "Travel",
  "gia đình": "Family",
  "lương": "Salary",
  "thưởng": "Bonus",
  "đầu tư": "Investment",
  "thu nhập khác": "Other Income",
  "chi tiêu khác": "Other Expense",
  "khác": "Other",
  "chuyển khoản": "Transfer",
};

/**
 * Dịch tên danh mục mặc định của hệ thống sang tiếng Anh khi giao diện đang ở EN.
 * Giữ nguyên tên danh mục tự tạo của người dùng nếu không trùng từ điển hệ thống.
 */
export function translateCategoryName(name, code, langOverride) {
  const lang = langOverride ?? getCurrentLang();
  if (!name) return "";
  if (lang !== "en") return name;

  const upperCode = String(code || "").trim().toUpperCase();
  if (upperCode && SYSTEM_CATEGORY_EN_BY_CODE[upperCode]) {
    return SYSTEM_CATEGORY_EN_BY_CODE[upperCode];
  }

  const lowerName = String(name).trim().toLowerCase();
  if (SYSTEM_CATEGORY_EN_BY_VI[lowerName]) {
    return SYSTEM_CATEGORY_EN_BY_VI[lowerName];
  }

  return name;
}
