export const BATCH_STATUS_MAP = {
  staged: {
    label: "Chờ duyệt",
    badgeClass: "border-warning-border bg-warning-soft text-warning",
  },
  confirmed: {
    label: "Đã ghi sổ",
    badgeClass: "border-income-border bg-income-soft text-income",
  },
  expired: {
    label: "Hết hạn",
    badgeClass: "border-border bg-surface-subtle text-ink-muted",
  },
  failed: {
    label: "Lỗi",
    badgeClass: "border-danger-border bg-danger-soft text-danger",
  },
};

export const ROW_STATUS_MAP = {
  valid: {
    label: "Hợp lệ",
    badgeClass: "border-income-border bg-income-soft text-income",
  },
  imported: {
    label: "Đã ghi sổ",
    badgeClass: "border-brand-border bg-brand-soft text-brand",
  },
  duplicate: {
    label: "Trùng lặp",
    badgeClass: "border-warning-border bg-warning-soft text-warning",
  },
  invalid: {
    label: "Không hợp lệ",
    badgeClass: "border-danger-border bg-danger-soft text-danger",
  },
};

export const MAX_IMPORT_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
