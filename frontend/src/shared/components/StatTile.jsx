/**
 * Clean, calm Monarch-style KPI / summary stat tile for page headers & workspaces.
 */
export default function StatTile({
  label,
  value,
  sub = null,
  badge = null,
  valueClassName = "text-ink-primary",
  className = "",
}) {
  return (
    <div
      className={[
        "flex flex-col justify-between gap-1.5 rounded-[14px] border border-border bg-surface-1 p-3.5 shadow-2xs sm:p-4",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-ink-secondary">{label}</span>
        {badge}
      </div>
      <div
        className={[
          "text-financial-value text-[20px] sm:text-[22px]",
          valueClassName,
        ].join(" ")}
      >
        {value}
      </div>
      {sub && <div className="text-[11.5px] leading-snug text-ink-muted">{sub}</div>}
    </div>
  );
}
