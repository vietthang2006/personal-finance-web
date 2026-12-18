import { useId } from "react";
import { useI18n } from "@/shared/i18n/i18nContext";

const TONE_COLORS = {
  brand: { stroke: "var(--color-brand)", strokeEnd: "var(--color-brand)" },
  aurora: { stroke: "var(--color-brand)", strokeEnd: "var(--color-brand)" },
  income: { stroke: "var(--color-income)", strokeEnd: "var(--color-income)" },
  expense: { stroke: "var(--color-expense)", strokeEnd: "var(--color-expense)" },
  transfer: { stroke: "var(--color-transfer)", strokeEnd: "var(--color-transfer)" },
  neutral: { stroke: "var(--color-ink-muted)", strokeEnd: "var(--color-ink-muted)" },
};

const MIN_SPARKLINE_POINTS = 7;

export default function Sparkline({
  data = [],
  tone = "brand",
  width = 120,
  height = 36,
  filled = true,
  showEmptyLabel = false,
  className = "",
}) {
  const { lang } = useI18n();
  const gradId = useId();
  const points = (data || []).map((v) => Number(v)).filter((v) => Number.isFinite(v));

  if (points.length < MIN_SPARKLINE_POINTS) {
    if (!showEmptyLabel) return null;
    return (
      <span className="text-xs text-ink-muted">
        {lang === "en" ? "Not enough data" : "Chưa đủ dữ liệu"}
      </span>
    );
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const padX = 4;
  const padY = 5;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = points.map((v, i) => {
    const x = padX + (i / (points.length - 1)) * innerW;
    const y = padY + innerH - ((v - min) / range) * innerH;
    return [x, y];
  });

  const linePath = coords
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${height} L${coords[0][0].toFixed(1)},${height} Z`;
  const palette = TONE_COLORS[tone] ?? TONE_COLORS.brand;
  const [lastX, lastY] = coords[coords.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className={["max-w-full shrink-0 overflow-hidden", className].filter(Boolean).join(" ")}
    >
      <defs>
        <linearGradient id={`${gradId}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.stroke} stopOpacity="0.18" />
          <stop offset="100%" stopColor={palette.stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      {filled && <path d={areaPath} fill={`url(#${gradId}-fill)`} />}
      <path
        d={linePath}
        fill="none"
        stroke={palette.stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastX} cy={lastY} r="2.5" fill={palette.strokeEnd} />
    </svg>
  );
}
