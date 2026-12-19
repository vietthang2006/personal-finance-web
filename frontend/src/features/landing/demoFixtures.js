/**
 * Isolated marketing-only demo fixtures for the FINP Landing Page Interactive Preview.
 * Strictly frontend-only: never persisted to localStorage, profile, or backend.
 */

export const DEMO_CURRENCIES = ["VND", "USD", "GBP"];

export const DEMO_PREVIEW_DATA = {
  VND: {
    month: {
      netWorth: "184.500.000 ₫",
      assets: "192.000.000 ₫",
      liabilities: "−7.500.000 ₫",
      income: "+36.000.000 ₫",
      expense: "−16.450.000 ₫",
      netCashflow: "+19.550.000 ₫",
      savingsRate: "54,3%",
      safeDaily: "650.000 ₫",
      bars: [44, 62, 48, 76, 68, 90, 74],
      wallets: [
        { name: "Vietcombank Lương", typeVi: "Ngân hàng", typeEn: "Bank", bal: "94.200.000\u00A0₫", kind: "bank" },
        { name: "Ví điện tử chi tiêu", typeVi: "Ví điện tử", typeEn: "E-Wallet", bal: "14.800.000\u00A0₫", kind: "e_wallet" },
        { name: "Tiết kiệm kỳ hạn", typeVi: "Tiết kiệm", typeEn: "Savings", bal: "83.000.000\u00A0₫", kind: "savings" },
        { name: "Thẻ tín dụng VCB", typeVi: "Dư nợ thẻ", typeEn: "Credit Card", bal: "−7.500.000\u00A0₫", kind: "credit_card" },
      ],
      budgets: [
        { nameVi: "Ăn uống & Cà phê", nameEn: "Dining & Coffee", spent: "4.600.000 ₫", limit: "5.500.000 ₫", pct: 84, warn: true },
        { nameVi: "Nhà ở & Hóa đơn", nameEn: "Housing & Utilities", spent: "7.200.000 ₫", limit: "9.000.000 ₫", pct: 80, warn: true },
        { nameVi: "Di chuyển", nameEn: "Transport", spent: "1.450.000 ₫", limit: "2.500.000 ₫", pct: 58, warn: false },
        { nameVi: "Mua sắm cá nhân", nameEn: "Shopping", spent: "3.200.000 ₫", limit: "5.000.000 ₫", pct: 64, warn: false },
      ],
      goals: [
        { nameVi: "Quỹ dự phòng 6 tháng", nameEn: "6-Month Emergency Fund", current: "78.000.000 ₫", target: "100.000.000 ₫", monthly: "5.500.000 ₫", pct: 78 },
        { nameVi: "Nâng cấp máy tính làm việc", nameEn: "Workstation Upgrade", current: "36.800.000 ₫", target: "40.000.000 ₫", monthly: "3.200.000 ₫", pct: 92 },
      ],
    },
    quarter: {
      netWorth: "184.500.000 ₫",
      assets: "192.000.000 ₫",
      liabilities: "−7.500.000 ₫",
      income: "+108.000.000 ₫",
      expense: "−51.200.000 ₫",
      netCashflow: "+56.800.000 ₫",
      savingsRate: "52,6%",
      safeDaily: "615.000 ₫",
      bars: [58, 66, 72, 64, 82, 86, 94],
      wallets: [
        { name: "Vietcombank Lương", typeVi: "Ngân hàng", typeEn: "Bank", bal: "94.200.000\u00A0₫", kind: "bank" },
        { name: "Ví điện tử chi tiêu", typeVi: "Ví điện tử", typeEn: "E-Wallet", bal: "14.800.000\u00A0₫", kind: "e_wallet" },
        { name: "Tiết kiệm kỳ hạn", typeVi: "Tiết kiệm", typeEn: "Savings", bal: "83.000.000\u00A0₫", kind: "savings" },
        { name: "Thẻ tín dụng VCB", typeVi: "Dư nợ thẻ", typeEn: "Credit Card", bal: "−7.500.000\u00A0₫", kind: "credit_card" },
      ],
      budgets: [
        { nameVi: "Ăn uống & Cà phê", nameEn: "Dining & Coffee", spent: "13.400.000 ₫", limit: "16.500.000 ₫", pct: 81, warn: true },
        { nameVi: "Nhà ở & Hóa đơn", nameEn: "Housing & Utilities", spent: "21.600.000 ₫", limit: "27.000.000 ₫", pct: 80, warn: true },
        { nameVi: "Di chuyển", nameEn: "Transport", spent: "4.800.000 ₫", limit: "7.500.000 ₫", pct: 64, warn: false },
        { nameVi: "Mua sắm cá nhân", nameEn: "Shopping", spent: "11.400.000 ₫", limit: "15.000.000 ₫", pct: 76, warn: false },
      ],
      goals: [
        { nameVi: "Quỹ dự phòng 6 tháng", nameEn: "6-Month Emergency Fund", current: "78.000.000 ₫", target: "100.000.000 ₫", monthly: "5.500.000 ₫", pct: 78 },
        { nameVi: "Nâng cấp máy tính làm việc", nameEn: "Workstation Upgrade", current: "36.800.000 ₫", target: "40.000.000 ₫", monthly: "3.200.000 ₫", pct: 92 },
      ],
    },
  },
  USD: {
    month: {
      netWorth: "$7,321.43",
      assets: "$7,619.05",
      liabilities: "−$297.62",
      income: "+$1,428.57",
      expense: "−$652.78",
      netCashflow: "+$775.79",
      savingsRate: "54.3%",
      safeDaily: "$25.79",
      bars: [44, 62, 48, 76, 68, 90, 74],
      wallets: [
        { name: "Vietcombank Payroll", typeVi: "Ngân hàng", typeEn: "Bank", bal: "$3,738.10", kind: "bank" },
        { name: "Daily E-Wallet", typeVi: "Ví điện tử", typeEn: "E-Wallet", bal: "$587.30", kind: "e_wallet" },
        { name: "Term Deposit", typeVi: "Tiết kiệm", typeEn: "Savings", bal: "$3,293.65", kind: "savings" },
        { name: "VCB Credit Card", typeVi: "Dư nợ thẻ", typeEn: "Credit Card", bal: "−$297.62", kind: "credit_card" },
      ],
      budgets: [
        { nameVi: "Ăn uống & Cà phê", nameEn: "Dining & Coffee", spent: "$182.54", limit: "$218.25", pct: 84, warn: true },
        { nameVi: "Nhà ở & Hóa đơn", nameEn: "Housing & Utilities", spent: "$285.71", limit: "$357.14", pct: 80, warn: true },
        { nameVi: "Di chuyển", nameEn: "Transport", spent: "$57.54", limit: "$99.21", pct: 58, warn: false },
        { nameVi: "Mua sắm cá nhân", nameEn: "Shopping", spent: "$126.98", limit: "$198.41", pct: 64, warn: false },
      ],
      goals: [
        { nameVi: "Quỹ dự phòng 6 tháng", nameEn: "6-Month Emergency Fund", current: "$3,095.24", target: "$3,968.25", monthly: "$218.25", pct: 78 },
        { nameVi: "Nâng cấp máy tính làm việc", nameEn: "Workstation Upgrade", current: "$1,460.32", target: "$1,587.30", monthly: "$126.98", pct: 92 },
      ],
    },
    quarter: {
      netWorth: "$7,321.43",
      assets: "$7,619.05",
      liabilities: "−$297.62",
      income: "+$4,285.71",
      expense: "−$2,031.75",
      netCashflow: "+$2,253.96",
      savingsRate: "52.6%",
      safeDaily: "$24.40",
      bars: [58, 66, 72, 64, 82, 86, 94],
      wallets: [
        { name: "Vietcombank Payroll", typeVi: "Ngân hàng", typeEn: "Bank", bal: "$3,738.10", kind: "bank" },
        { name: "Daily E-Wallet", typeVi: "Ví điện tử", typeEn: "E-Wallet", bal: "$587.30", kind: "e_wallet" },
        { name: "Term Deposit", typeVi: "Tiết kiệm", typeEn: "Savings", bal: "$3,293.65", kind: "savings" },
        { name: "VCB Credit Card", typeVi: "Dư nợ thẻ", typeEn: "Credit Card", bal: "−$297.62", kind: "credit_card" },
      ],
      budgets: [
        { nameVi: "Ăn uống & Cà phê", nameEn: "Dining & Coffee", spent: "$531.75", limit: "$654.76", pct: 81, warn: true },
        { nameVi: "Nhà ở & Hóa đơn", nameEn: "Housing & Utilities", spent: "$857.14", limit: "$1,071.43", pct: 80, warn: true },
        { nameVi: "Di chuyển", nameEn: "Transport", spent: "$190.48", limit: "$297.62", pct: 64, warn: false },
        { nameVi: "Mua sắm cá nhân", nameEn: "Shopping", spent: "$452.38", limit: "$595.24", pct: 76, warn: false },
      ],
      goals: [
        { nameVi: "Quỹ dự phòng 6 tháng", nameEn: "6-Month Emergency Fund", current: "$3,095.24", target: "$3,968.25", monthly: "$218.25", pct: 78 },
        { nameVi: "Nâng cấp máy tính làm việc", nameEn: "Workstation Upgrade", current: "$1,460.32", target: "$1,587.30", monthly: "$126.98", pct: 92 },
      ],
    },
  },
  GBP: {
    month: {
      netWorth: "£5,765.62",
      assets: "£6,000.00",
      liabilities: "−£234.38",
      income: "+£1,125.00",
      expense: "−£514.06",
      netCashflow: "+£610.94",
      savingsRate: "54.3%",
      safeDaily: "£20.31",
      bars: [44, 62, 48, 76, 68, 90, 74],
      wallets: [
        { name: "Vietcombank Payroll", typeVi: "Ngân hàng", typeEn: "Bank", bal: "£2,943.75", kind: "bank" },
        { name: "Daily E-Wallet", typeVi: "Ví điện tử", typeEn: "E-Wallet", bal: "£462.50", kind: "e_wallet" },
        { name: "Term Deposit", typeVi: "Tiết kiệm", typeEn: "Savings", bal: "£2,593.75", kind: "savings" },
        { name: "VCB Credit Card", typeVi: "Dư nợ thẻ", typeEn: "Credit Card", bal: "−£234.38", kind: "credit_card" },
      ],
      budgets: [
        { nameVi: "Ăn uống & Cà phê", nameEn: "Dining & Coffee", spent: "£143.75", limit: "£171.88", pct: 84, warn: true },
        { nameVi: "Nhà ở & Hóa đơn", nameEn: "Housing & Utilities", spent: "£225.00", limit: "£281.25", pct: 80, warn: true },
        { nameVi: "Di chuyển", nameEn: "Transport", spent: "£45.31", limit: "£78.13", pct: 58, warn: false },
        { nameVi: "Mua sắm cá nhân", nameEn: "Shopping", spent: "£100.00", limit: "£156.25", pct: 64, warn: false },
      ],
      goals: [
        { nameVi: "Quỹ dự phòng 6 tháng", nameEn: "6-Month Emergency Fund", current: "£2,437.50", target: "£3,125.00", monthly: "£171.88", pct: 78 },
        { nameVi: "Nâng cấp máy tính làm việc", nameEn: "Workstation Upgrade", current: "£1,150.00", target: "£1,250.00", monthly: "£100.00", pct: 92 },
      ],
    },
    quarter: {
      netWorth: "£5,765.62",
      assets: "£6,000.00",
      liabilities: "−£234.38",
      income: "+£3,375.00",
      expense: "−£1,600.00",
      netCashflow: "+£1,775.00",
      savingsRate: "52.6%",
      safeDaily: "£19.22",
      bars: [58, 66, 72, 64, 82, 86, 94],
      wallets: [
        { name: "Vietcombank Payroll", typeVi: "Ngân hàng", typeEn: "Bank", bal: "£2,943.75", kind: "bank" },
        { name: "Daily E-Wallet", typeVi: "Ví điện tử", typeEn: "E-Wallet", bal: "£462.50", kind: "e_wallet" },
        { name: "Term Deposit", typeVi: "Tiết kiệm", typeEn: "Savings", bal: "£2,593.75", kind: "savings" },
        { name: "VCB Credit Card", typeVi: "Dư nợ thẻ", typeEn: "Credit Card", bal: "−£234.38", kind: "credit_card" },
      ],
      budgets: [
        { nameVi: "Ăn uống & Cà phê", nameEn: "Dining & Coffee", spent: "£418.75", limit: "£515.63", pct: 81, warn: true },
        { nameVi: "Nhà ở & Hóa đơn", nameEn: "Housing & Utilities", spent: "£675.00", limit: "£843.75", pct: 80, warn: true },
        { nameVi: "Di chuyển", nameEn: "Transport", spent: "£150.00", limit: "£234.38", pct: 64, warn: false },
        { nameVi: "Mua sắm cá nhân", nameEn: "Shopping", spent: "£356.25", limit: "£468.75", pct: 76, warn: false },
      ],
      goals: [
        { nameVi: "Quỹ dự phòng 6 tháng", nameEn: "6-Month Emergency Fund", current: "£2,437.50", target: "£3,125.00", monthly: "£171.88", pct: 78 },
        { nameVi: "Nâng cấp máy tính làm việc", nameEn: "Workstation Upgrade", current: "£1,150.00", target: "£1,250.00", monthly: "£100.00", pct: 92 },
      ],
    },
  },
};
