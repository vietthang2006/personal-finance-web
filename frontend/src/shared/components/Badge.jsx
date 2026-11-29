const VARIANTS = {
  neutral: "bg-brand-50 text-ink-secondary",
  brand: "bg-brand-100 text-brand-700",
  income: "bg-income-bg text-income",
  expense: "bg-expense-bg text-expense",
  transfer: "bg-transfer-bg text-transfer",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
};

const SIZES = {
  sm: "px-2.5 py-0.5 text-xs gap-1",
  md: "px-3 py-1 text-[13px] gap-1.5",
};

export default function Badge({
  variant = "neutral",
  size = "sm",
  icon = null,
  className = "",
  children,
}) {
  return (
    <span
      className={[
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full font-medium",
        VARIANTS[variant] ?? VARIANTS.neutral,
        SIZES[size] ?? SIZES.sm,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {icon && (
        <span className="inline-flex shrink-0 items-center [&>svg]:size-3.5" aria-hidden="true">
          {icon}
        </span>
      )}
      <span>{children}</span>
    </span>
  );
}
