const TONES = {
  brand: "bg-brand-100 text-brand-700",
  income: "bg-income-bg text-income",
  expense: "bg-expense-bg text-expense",
  transfer: "bg-transfer-bg text-transfer",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-brand-50 text-ink-secondary",
};

const SIZES = {
  sm: "size-8 text-xs [&>svg]:size-4",
  md: "size-10 text-[13px] [&>svg]:size-[18px]",
  lg: "size-14 text-lg [&>svg]:size-6",
};

function getInitials(name) {
  const raw = String(name || "U").trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return raw.slice(0, 2).toUpperCase();
}

export default function Avatar({
  name,
  icon = null,
  tone = "brand",
  size = "md",
  className = "",
}) {
  return (
    <span
      aria-hidden="true"
      className={[
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none",
        TONES[tone] ?? TONES.brand,
        SIZES[size] ?? SIZES.md,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {icon ?? getInitials(name)}
    </span>
  );
}
