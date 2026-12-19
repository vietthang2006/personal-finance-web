/**
 * Quiet status indicator for routine states (neutral, income, brand, transfer) —
 * plain text with a subtle dot, zero boxed pill clutter.
 * Filled/bordered pill reserved strictly for alerts (warning, danger, expense).
 */
const ALERT_VARIANTS = {
  warning: "rounded-full border border-warning-border bg-warning-bg px-2.5 py-0.5 text-warning",
  danger: "rounded-full border border-danger-border bg-danger-bg px-2.5 py-0.5 text-danger",
  expense: "rounded-full border border-expense-border bg-expense-bg px-2.5 py-0.5 text-expense",
};

const QUIET_VARIANTS = {
  neutral: { text: "text-ink-secondary", dot: "bg-ink-muted" },
  brand: { text: "text-brand", dot: "bg-brand" },
  income: { text: "text-income", dot: "bg-income" },
  transfer: { text: "text-transfer", dot: "bg-transfer" },
};

const SIZES = {
  sm: "text-xs gap-1.5",
  md: "text-[13px] gap-1.5",
};

export default function Badge({
  variant = "neutral",
  size = "sm",
  icon = null,
  className = "",
  title,
  children,
}) {
  const isAlert = Boolean(ALERT_VARIANTS[variant]);

  if (isAlert) {
    return (
      <span
        title={title}
        className={[
          "inline-flex shrink-0 items-center whitespace-nowrap font-medium",
          ALERT_VARIANTS[variant],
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

  const quiet = QUIET_VARIANTS[variant] ?? QUIET_VARIANTS.neutral;
  return (
    <span
      title={title}
      className={[
        "inline-flex shrink-0 items-center whitespace-nowrap font-medium",
        quiet.text,
        SIZES[size] ?? SIZES.sm,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {icon ? (
        <span className="inline-flex shrink-0 items-center [&>svg]:size-3.5" aria-hidden="true">
          {icon}
        </span>
      ) : (
        <span className={["size-1.5 shrink-0 rounded-full", quiet.dot].join(" ")} aria-hidden="true" />
      )}
      <span>{children}</span>
    </span>
  );
}
