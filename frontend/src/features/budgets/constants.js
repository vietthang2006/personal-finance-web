export const PERIOD_TYPES = [
  { value: "monthly", label: "Theo tháng" },
  { value: "quarterly", label: "Theo quý" },
  { value: "yearly", label: "Theo năm" },
  { value: "custom", label: "Tùy chỉnh ngày" },
];

export const PERIOD_TYPE_MAP = Object.fromEntries(
  PERIOD_TYPES.map((p) => [p.value, p.label])
);

export const BUDGET_STATUS_MAP = {
  active: {
    label: "Đang áp dụng",
    badgeClass: "border-income-border bg-income-soft text-income",
  },
  archived: {
    label: "Đã lưu trữ",
    badgeClass: "border-border bg-surface-subtle text-ink-secondary",
  },
};

export const ALERT_LEVEL_MAP = {
  warning: {
    label: "Sắp chạm trần",
    badgeClass: "border-warning-border bg-warning-soft text-warning",
  },
  exceeded: {
    label: "Vượt hạn mức",
    badgeClass: "border-danger-border bg-danger-soft text-danger",
  },
};

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatISO(y, m, d) {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

export function defaultPeriodDates(periodType) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;

  if (periodType === "monthly") {
    const lastDay = new Date(y, m, 0).getDate();
    return { start_date: formatISO(y, m, 1), end_date: formatISO(y, m, lastDay) };
  }
  if (periodType === "quarterly") {
    const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
    const qEndMonth = qStartMonth + 2;
    const lastDay = new Date(y, qEndMonth, 0).getDate();
    return {
      start_date: formatISO(y, qStartMonth, 1),
      end_date: formatISO(y, qEndMonth, lastDay),
    };
  }
  if (periodType === "yearly") {
    return { start_date: formatISO(y, 1, 1), end_date: formatISO(y, 12, 31) };
  }
  const lastDay = new Date(y, m, 0).getDate();
  return { start_date: formatISO(y, m, 1), end_date: formatISO(y, m, lastDay) };
}
