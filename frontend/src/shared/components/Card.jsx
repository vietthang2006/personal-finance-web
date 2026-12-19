const TINTS = {
  default: "bg-surface-1 border-border",
  raised: "bg-surface-2 border-border",
  glass: "glass-panel border-border",
  brunswick: "bg-aurora-header text-[#EAF0F6] border-[#263240]",
  lavender: "bg-kpi-lavender border-border",
  violet: "bg-kpi-violet border-border",
  mint: "bg-kpi-mint border-income-border/60",
  peach: "bg-kpi-peach border-expense-border/60",
};

const PADDINGS = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
};

const BLOB_STYLES = {
  lavender:
    "radial-gradient(circle at 100% 0%, rgb(106 168 255 / 0.10) 0%, transparent 56%)",
  violet:
    "radial-gradient(circle at 100% 0%, rgb(34 195 230 / 0.10) 0%, transparent 56%)",
  mint:
    "radial-gradient(circle at 100% 0%, rgb(46 230 166 / 0.12) 0%, transparent 56%)",
  peach:
    "radial-gradient(circle at 100% 0%, rgb(255 122 107 / 0.12) 0%, transparent 56%)",
  brunswick:
    "radial-gradient(circle at 92% 10%, rgb(46 230 166 / 0.16) 0%, transparent 52%)",
  default:
    "radial-gradient(circle at 95% 0%, rgb(46 230 166 / 0.06) 0%, transparent 50%)",
  raised:
    "radial-gradient(circle at 95% 0%, rgb(34 195 230 / 0.06) 0%, transparent 50%)",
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
        "relative overflow-hidden rounded-[16px] border shadow-card",
        TINTS[tint] ?? TINTS.default,
        !headerBand && (PADDINGS[padding] ?? PADDINGS.md),
        interactive &&
          "motion-lift transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-card-hover",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {decorative && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: BLOB_STYLES[tint] ?? BLOB_STYLES.default }}
        />
      )}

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
