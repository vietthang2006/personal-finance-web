/**
 * Isolated illustrative DEMO datasets for the FINP Landing Page showcase.
 * NEVER connected to backend APIs, user accounts, or localStorage.
 */

export const SHOWCASE_NET_WORTH_SERIES = [
  { label: "01/11", value: 162.4 },
  { label: "05/11", value: 165.8 },
  { label: "10/11", value: 164.2 },
  { label: "15/11", value: 169.5 },
  { label: "20/11", value: 173.1 },
  { label: "25/11", value: 176.4 },
  { label: "30/11", value: 178.9 },
  { label: "05/12", value: 181.2 },
  { label: "10/12", value: 182.6 },
  { label: "15/12", value: 184.5 },
];

export const SHOWCASE_INCOME_EXPENSE = [
  { period: "T7", income: 34.0, expense: 19.2 },
  { period: "T8", income: 35.5, expense: 21.8 },
  { period: "T9", income: 34.8, expense: 17.4 },
  { period: "T10", income: 38.2, expense: 18.9 },
  { period: "T11", income: 36.0, expense: 17.1 },
  { period: "T12", income: 36.0, expense: 16.45 },
];

export const SHOWCASE_SPENDING_DONUT = [
  { id: "housing", labelVi: "Nhà ở & tiện ích", labelEn: "Housing & Utilities", amount: "6,8 Tr", value: 6.8, pct: 41.3, color: "var(--chart-1)" },
  { id: "food", labelVi: "Ăn uống", labelEn: "Dining & Groceries", amount: "4,4 Tr", value: 4.4, pct: 26.7, color: "var(--chart-3)" },
  { id: "transport", labelVi: "Di chuyển", labelEn: "Transportation", amount: "2,1 Tr", value: 2.1, pct: 12.8, color: "var(--chart-2)" },
  { id: "lifestyle", labelVi: "Mua sắm & giải trí", labelEn: "Lifestyle", amount: "1,95 Tr", value: 1.95, pct: 11.9, color: "var(--chart-4)" },
  { id: "other", labelVi: "Chi khác", labelEn: "Other", amount: "1,2 Tr", value: 1.2, pct: 7.3, color: "var(--chart-7)" },
];

export const SHOWCASE_ACCOUNTS = [
  {
    id: "vcb",
    name: "Vietcombank Thanh toán",
    subVi: "Ngân hàng · VND",
    subEn: "Checking · VND",
    balance: "48.200.000 ₫",
    delta: "+12,4%",
    kind: "asset",
    spark: [34, 38, 36, 42, 41, 45, 48],
  },
  {
    id: "tcb",
    name: "Techcombank Tích lũy",
    subVi: "Tiết kiệm · VND",
    subEn: "Savings · VND",
    balance: "112.000.000 ₫",
    delta: "+4,2%",
    kind: "asset",
    spark: [96, 98, 101, 104, 107, 110, 112],
  },
  {
    id: "usd",
    name: "Ví Ngoại tệ USD",
    subVi: "Đa tiền tệ · Quy đổi VCB",
    subEn: "Multi-currency · VCB FX",
    balance: "1.200 USD (≈30,5 Tr)",
    delta: "+1,1%",
    kind: "asset",
    spark: [28, 29, 29, 30, 30, 30.2, 30.5],
  },
  {
    id: "card",
    name: "Thẻ tín dụng Visa",
    subVi: "Dư nợ hiện tại · VND",
    subEn: "Credit Card Balance",
    balance: "−6.200.000 ₫",
    delta: "14% hạn mức",
    kind: "liability",
    spark: [8, 7.5, 9, 7, 6.8, 6.4, 6.2],
  },
];

export const SHOWCASE_GOALS = [
  {
    id: "emergency",
    titleVi: "Quỹ dự phòng 6 tháng",
    titleEn: "Emergency Fund",
    amountVi: "64.000.000 ₫",
    targetVi: "100.000.000 ₫",
    pct: 64,
    accent: "from-[#16382E] via-[#1E5042] to-[#278A70]",
    badgeVi: "Đang tích lũy",
    badgeEn: "On track",
    metaVi: "Cần góp 6 Tr/tháng",
    metaEn: "6M/mo target",
    storyKey: "track",
  },
  {
    id: "travel",
    titleVi: "Du lịch Nhật Bản",
    titleEn: "Japan Trip",
    amountVi: "28.500.000 ₫",
    targetVi: "45.000.000 ₫",
    pct: 63,
    accent: "from-[#1E3A5F] via-[#2B5A8E] to-[#648CC3]",
    badgeVi: "Còn 5 tháng",
    badgeEn: "5 months left",
    metaVi: "Cần góp 3,3 Tr/tháng",
    metaEn: "3.3M/mo target",
    storyKey: "plan",
  },
  {
    id: "budget",
    titleVi: "Ngân sách tháng 12",
    titleEn: "December Budget",
    amountVi: "16.450.000 ₫",
    targetVi: "22.000.000 ₫",
    pct: 75,
    accent: "from-[#4A3B22] via-[#7A5E2A] to-[#B87E1A]",
    badgeVi: "Trong tầm kiểm soát",
    badgeEn: "Under limit",
    metaVi: "Còn lại 5,55 Tr",
    metaEn: "5.55M remaining",
    storyKey: "budget",
  },
  {
    id: "laptop",
    titleVi: "Nâng cấp MacBook Pro",
    titleEn: "New Laptop Goal",
    amountVi: "32.000.000 ₫",
    targetVi: "40.000.000 ₫",
    pct: 80,
    accent: "from-[#2D3538] via-[#404E54] to-[#65A6A0]",
    badgeVi: "Sắp đạt mục tiêu",
    badgeEn: "Almost there",
    metaVi: "Còn 8 Tr để hoàn thành",
    metaEn: "8M left to reach",
    storyKey: "import",
  },
];

export const SHOWCASE_SANKEY_SUMMARY = {
  income: [
    { id: "salary", labelVi: "Lương chính", labelEn: "Salary", value: 31, pct: "86%", color: "var(--color-brand)" },
    { id: "freelance", labelVi: "Thu nhập phụ", labelEn: "Side Income", value: 5, pct: "14%", color: "var(--chart-6)" },
  ],
  allocation: [
    { id: "surplus", labelVi: "Thặng dư & Tiết kiệm", labelEn: "Surplus & Savings", value: 19.55, pct: "54%", color: "var(--color-income)" },
    { id: "housing", labelVi: "Nhà ở & tiện ích", labelEn: "Housing", value: 6.8, pct: "19%", color: "var(--chart-5)" },
    { id: "food", labelVi: "Ăn uống", labelEn: "Food", value: 4.4, pct: "12%", color: "var(--chart-3)" },
    { id: "other", labelVi: "Di chuyển & khác", labelEn: "Transport & Other", value: 5.25, pct: "15%", color: "var(--chart-2)" },
  ],
};
