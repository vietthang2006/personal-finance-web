import { SUPPORTED_CURRENCIES } from "@/shared/lib/currencies";

export { SUPPORTED_CURRENCIES };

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

export const RATE_TYPES = [
  { value: "transfer_buy", label: "Mua chuyển khoản" },
  { value: "cash_buy", label: "Mua tiền mặt" },
  { value: "sell", label: "Bán ra" },
];
