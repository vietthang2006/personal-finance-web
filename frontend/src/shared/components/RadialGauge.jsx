const STATUS_PALETTE = {
  brand: {
    activeStart: "#8B7BF2",
    activeEnd: "#5B49D6",
    inactive: "var(--color-brand-100)",
    valueClass: "text-ink-primary",
  },
  income: {
    activeStart: "#10B981",
    activeEnd: "#046C4E",
    inactive: "var(--color-income-bg)",
    valueClass: "text-income",
  },
  warning: {
    activeStart: "#F59E0B",
    activeEnd: "#B45309",
    inactive: "var(--color-warning-bg)",
    valueClass: "text-warning",
  },
  danger: {
    activeStart: "#EF4444",
    activeEnd: "#B91C1C",
    inactive: "var(--color-danger-bg)",
    valueClass: "text-danger",
  },
};

function interpolateHex(hexA, hexB, t) {
  const a = [
    parseInt(hexA.slice(1, 3), 16),
    parseInt(hexA.slice(3, 5), 16),
    parseInt(hexA.slice(5, 7), 16),
  ];
  const b = [
    parseInt(hexB.slice(1, 3), 16),
    parseInt(hexB.slice(3, 5), 16),
    parseInt(hexB.slice(5, 7), 16),
  ];
  const mix = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${mix[0]} ${mix[1]} ${mix[2]})`;
}

export default function RadialGauge({
  value = 0,
  label = "",
  status = "brand",
  size = 160,
  segments = 36,
  className = "",
}) {
  const numeric = Number.isFinite(Number(value)) ? Number(value) : 0;
  const clamped = Math.min(100, Math.max(0, numeric));
  const filledCount = Math.round((clamped / 100) * segments);
  const palette = STATUS_PALETTE[status] ?? STATUS_PALETTE.brand;

  const isCompact = size <= 116;
  const cx = size / 2;
  const cy = size / 2;
  const tickLength = isCompact ? 11 : 15;
  const tickWidth = isCompact ? 3.2 : 4;
  const radius = size / 2 - tickLength - 4;

  const ticks = [];
  for (let i = 0; i < segments; i += 1) {
    const angle = (i / segments) * 360;
    const isFilled = i < filledCount;
    const fill = isFilled
      ? interpolateHex(
          palette.activeStart,
          palette.activeEnd,
          filledCount > 1 ? i / (filledCount - 1) : 1
        )
      : palette.inactive;

    ticks.push(
      <rect
        key={i}
        x={cx - tickWidth / 2}
        y={cy - radius - tickLength}
        width={tickWidth}
        height={tickLength}
        rx={tickWidth / 2}
        fill={fill}
        transform={`rotate(${angle} ${cx} ${cy})`}
      />
    );
  }

  const displayPercent =
    clamped >= 100 || Number.isInteger(numeric)
      ? `${Math.round(numeric)}%`
      : `${numeric.toFixed(1)}%`;

  return (
    <div
      role="img"
      aria-label={`${label ? `${label}: ` : ""}${numeric.toFixed(1)}%`}
      className={[
        "relative inline-flex shrink-0 items-center justify-center",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
      >
        {ticks}
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
        <span
          className={[
            "font-semibold tracking-tight tabular-nums leading-none",
            isCompact ? "text-xl" : "text-[30px]",
            palette.valueClass,
          ].join(" ")}
        >
          {displayPercent}
        </span>
        {label && (
          <span
            className={[
              "mt-1 font-medium text-ink-muted leading-tight",
              isCompact ? "text-[11px]" : "text-xs",
            ].join(" ")}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
