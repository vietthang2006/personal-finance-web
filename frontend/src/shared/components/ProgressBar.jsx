const FILL_CLASSES = {
  brand: "bg-brand-600",
  income: "bg-income",
  expense: "bg-expense",
  warning: "bg-amber-500",
  danger: "bg-danger",
};

const TRACK_HEIGHTS = {
  sm: "h-1.5",
  md: "h-2",
  lg: "h-2.5",
};

export default function ProgressBar({
  value = 0,
  status = "brand",
  ariaLabel,
  height = "md",
  className = "",
}) {
  const numeric = Number.isFinite(Number(value)) ? Number(value) : 0;
  const clamped = Math.min(100, Math.max(0, numeric));

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(numeric)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={[
        "w-full overflow-hidden rounded-full bg-brand-100",
        TRACK_HEIGHTS[height] ?? TRACK_HEIGHTS.md,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        className={[
          "h-full rounded-full transition-[width] duration-300",
          FILL_CLASSES[status] ?? FILL_CLASSES.brand,
        ].join(" ")}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
