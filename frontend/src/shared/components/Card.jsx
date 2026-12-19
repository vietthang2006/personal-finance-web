const TINTS = {
  default: "bg-surface-1 border-border shadow-2xs",
  raised: "bg-surface-2 border-border-soft shadow-none",
  flat: "bg-surface-alt border-border-soft shadow-none",
  borderless: "bg-surface-1 border-transparent shadow-none",
  glass: "glass-panel border-border shadow-xs",
  brunswick: "bg-[#16382E] text-[#F2F7F5] border-[#244E42] shadow-xs",
  lavender: "bg-kpi-lavender border-border-soft shadow-none",
  violet: "bg-kpi-violet border-border-soft shadow-none",
  mint: "bg-kpi-mint border-income-border/60 shadow-none",
  peach: "bg-kpi-peach border-expense-border/60 shadow-none",
};

const PADDINGS = {
  none: "",
  xs: "p-3 sm:p-3.5",
  sm: "p-3.5 sm:p-4",
  md: "p-4 sm:p-5",
  lg: "p-5 sm:p-6",
};

export default function Card({
  as = "div",
  tint = "default",
  padding = "md",
  interactive = false,
  decorative = false,
  headerBand = null,
  className = "",
  children,
  ...props
}) {
  const Tag = as;

  return (
    <Tag
      className={[
        "relative overflow-hidden rounded-[14px] border",
        TINTS[tint] ?? TINTS.default,
        !headerBand && (PADDINGS[padding] ?? PADDINGS.md),
        interactive &&
          "motion-lift transition-[transform,box-shadow,border-color] duration-150 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-card-hover",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {headerBand ? (
        <div className="relative z-10 flex h-full flex-col">
          <div className="card-tier-header px-5 py-3.5">{headerBand}</div>
          <div className={`flex-1 ${PADDINGS[padding] ?? PADDINGS.md}`}>{children}</div>
        </div>
      ) : decorative ? (
        <div className="relative z-10 h-full">{children}</div>
      ) : (
        children
      )}
    </Tag>
  );
}
