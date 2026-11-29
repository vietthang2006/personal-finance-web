export const GOAL_STATUS_MAP = {
  active: {
    label: "Đang tích lũy",
    badgeClass: "border-brand-border bg-brand-soft text-brand",
  },
  achieved: {
    label: "Đã hoàn thành",
    badgeClass: "border-income-border bg-income-soft text-income",
  },
  cancelled: {
    label: "Đã hủy",
    badgeClass: "border-border bg-surface-subtle text-ink-muted",
  },
};

export function tomorrowISODate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
