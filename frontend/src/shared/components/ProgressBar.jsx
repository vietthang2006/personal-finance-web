const FILL_CLASSES = {
  brand: "bg-brand",
  income: "bg-income",
  expense: "bg-expense",
  warning: "bg-warning",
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
  paceMarker = null,
  paceLabel,
  ariaLabel,
  height = "md",
  className = "",
}) {
  const numeric = Number.isFinite(Number(value)) ? Number(value) : 0;
  const clamped = Math.min(100, Math.max(0, numeric));
  const hasPace =
    paceMarker !== null &&
    paceMarker !== undefined &&
    Number.isFinite(Number(paceMarker));
  const clampedPace = hasPace ? Math.min(100, Math.max(0, Number(paceMarker))) : null;

  return (
    <div className={["relative w-full", className].filter(Boolean).join(" ")}>
      <div
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuenow={Math.round(numeric)}
        aria-valuemin={0}
        aria-valuemax={100}
        className={[
          "w-full overflow-hidden rounded-full bg-surface-3/90",
          TRACK_HEIGHTS[height] ?? TRACK_HEIGHTS.md,
        ].join(" ")}
      >
        <div
          className={[
            "h-full rounded-full transition-[width] duration-500 ease-out",
            FILL_CLASSES[status] ?? FILL_CLASSES.brand,
          ].join(" ")}
          style={{ width: `${clamped}%` }}
        />
      </div>

      {hasPace && (
        <span
          title={paceLabel}
          aria-hidden="true"
          style={{ left: `${clampedPace}%` }}
          className="pointer-events-none absolute top-1/2 h-3.5 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-primary/80 shadow-2xs"
        />
      )}
    </div>
  );
}
