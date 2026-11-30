import { SUPPORTED_CURRENCIES } from "@/shared/lib/currencies";

export { SUPPORTED_CURRENCIES };

export const ACCOUNT_KINDS = [
  {
    value: "cash",
    label: "Tiền mặt",
    enLabel: "Cash",
    badgeClass: "border-income-border bg-income-soft text-income",
  },
  {
    value: "bank",
    label: "Ngân hàng",
    enLabel: "Bank",
    badgeClass: "border-brand-border bg-brand-soft text-brand",
  },
  {
    value: "e_wallet",
    label: "Ví điện tử",
    enLabel: "E-Wallet",
    badgeClass: "border-border bg-surface-subtle text-ink-secondary",
  },
  {
    value: "savings",
    label: "Tiết kiệm",
    enLabel: "Savings",
    badgeClass: "border-warning-border bg-warning-soft text-warning",
  },
  {
    value: "credit_card",
    label: "Thẻ tín dụng",
    enLabel: "Credit Card",
    badgeClass: "border-expense-border bg-expense-soft text-expense",
  },
];

export const ACCOUNT_KIND_MAP = Object.fromEntries(
  ACCOUNT_KINDS.map((item) => [item.value, item])
);

export const RATE_TYPES = [
  { value: "transfer_buy", label: "Mua chuyển khoản", enLabel: "Transfer Buy" },
  { value: "cash_buy", label: "Mua tiền mặt", enLabel: "Cash Buy" },
  { value: "sell", label: "Bán ra", enLabel: "Sell" },
];
