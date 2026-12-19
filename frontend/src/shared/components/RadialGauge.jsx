import { useId } from "react";
import { formatPercent } from "@/shared/lib/formatMoney";

const STATUS_PALETTE = {
  brand: {
    start: "var(--color-brand-400)",
    end: "var(--color-brand-600)",
    track: "var(--color-surface-3)",
    valueClass: "text-ink-primary",
  },
  income: {
    start: "var(--color-income)",
    end: "var(--color-brand-600)",
    track: "var(--color-income-bg)",
    valueClass: "text-income",
  },
  warning: {
    start: "var(--color-warning)",
    end: "#B87E1A",
    track: "var(--color-warning-bg)",
    valueClass: "text-warning",
  },
  danger: {
    start: "var(--color-expense)",
    end: "var(--color-danger)",
    track: "var(--color-danger-bg)",
    valueClass: "text-danger",
  },
  neutral: {
    start: "var(--color-ink-muted)",
    end: "var(--color-ink-muted)",
    track: "var(--color-border-soft)",
    valueClass: "text-ink-muted",
  },
};

/**
 * Vòng tiến độ nét liền (Solid SVG Progress Ring) dùng stroke-dasharray theo %.
 * Đảm bảo phần trăm ở tâm luôn thoáng, không bị đè nét và không gây nhầm với spinner tải.
 */
export default function RadialGauge({
  value = 0,
  label = "",
  status = "brand",
  size = 148,
  className = "",
}) {
  const uid = useId().replace(/:/g, "");
  const numeric = Number.isFinite(Number(value)) ? Number(value) : 0;
  const clamped = Math.min(100, Math.max(0, numeric));
  const palette = STATUS_PALETTE[status] ?? STATUS_PALETTE.brand;

  const isSmall = size <= 96;
  const isCompact = size <= 120;
  const strokeWidth = isSmall ? 7 : isCompact ? 9 : 11;
  const radius = (size - strokeWidth) / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  const displayPercent =
    clamped >= 100 || Number.isInteger(numeric)
      ? `${Math.round(numeric)}%`
      : formatPercent(numeric, 1);

  return (
    <div
      role="img"
      aria-label={`${label ? `${label}: ` : ""}${displayPercent}`}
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
        className="-rotate-90"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`ring-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.start} />
            <stop offset="100%" stopColor={palette.end} />
          </linearGradient>
        </defs>

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.track}
          strokeWidth={strokeWidth}
        />

        {clamped > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#ring-${uid})`}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
        )}
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
        <span
          className={[
            "font-bold tracking-tight tabular-nums leading-none",
            isSmall ? "text-base" : isCompact ? "text-lg" : "text-2xl",
            palette.valueClass,
          ].join(" ")}
        >
          {displayPercent}
        </span>
        {label && (
          <span
            className={[
              "mt-1 font-medium text-ink-secondary leading-tight",
              isSmall ? "text-[10px]" : "text-xs",
            ].join(" ")}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
