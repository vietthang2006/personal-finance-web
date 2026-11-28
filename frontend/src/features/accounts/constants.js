export const ACCOUNT_KINDS = [
  {
    value: "cash",
    label: "Tiền mặt",
    badgeClass: "border-income-border bg-income-soft text-income",
  },
  {
    value: "bank",
    label: "Ngân hàng",
    badgeClass: "border-brand-border bg-brand-soft text-brand",
  },
  {
    value: "e_wallet",
    label: "Ví điện tử",
    badgeClass: "border-border bg-surface-subtle text-ink-secondary",
  },
  {
    value: "savings",
    label: "Tiết kiệm",
    badgeClass: "border-warning-border bg-warning-soft text-warning",
  },
  {
    value: "credit_card",
    label: "Thẻ tín dụng",
    badgeClass: "border-expense-border bg-expense-soft text-expense",
  },
];

export const ACCOUNT_KIND_MAP = Object.fromEntries(
  ACCOUNT_KINDS.map((item) => [item.value, item])
);

export const SUPPORTED_CURRENCIES = [
  { code: "VND", label: "VND - Việt Nam Đồng (₫)" },
  { code: "USD", label: "USD - Đô la Mỹ ($)" },
  { code: "EUR", label: "EUR - Euro (€)" },
  { code: "GBP", label: "GBP - Bảng Anh (£)" },
  { code: "JPY", label: "JPY - Yên Nhật (¥)" },
  { code: "KRW", label: "KRW - Won Hàn Quốc (₩)" },
];
