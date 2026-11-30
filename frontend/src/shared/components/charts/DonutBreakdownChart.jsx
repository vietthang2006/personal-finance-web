import { useState } from "react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";

const DONUT_PALETTE = [
  "#6C5CE7",
  "#059669",
  "#EA580C",
  "#0284C7",
  "#A855F7",
  "#D97706",
];

/**
 * Biểu đồ tròn Donut tương tác bằng SVG kèm chú giải bên cạnh.
 */
export default function DonutBreakdownChart({
  items = [],
  totalDecimal = "0.00",
  totalLabel,
  currency = "VND",
}) {
  const { lang } = useI18n();
  const resolvedTotalLabel = totalLabel ?? (lang === "en" ? "Total" : "Tổng cộng");
  const [activeIndex, setActiveIndex] = useState(null);

  const size = 188;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const slices = items.reduce((acc, item, idx) => {
    const prevOffset =
      acc.length > 0 ? acc[acc.length - 1].nextOffset : 0;
    const pct = Math.max(0, Number(item.percent) || 0);
    const dashLen = (pct / 100) * circumference;
    acc.push({
      ...item,
      color: item.color ?? DONUT_PALETTE[idx % DONUT_PALETTE.length],
      dashLen,
      dashOffset: -prevOffset,
      nextOffset: prevOffset + dashLen,
    });
    return acc;
  }, []);

  const activeItem = activeIndex !== null ? slices[activeIndex] : null;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 sm:flex-row sm:items-center">
      {/* Vòng Donut SVG */}
      <div className="relative flex shrink-0 items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 select-none"
          role="img"
          aria-label={
            lang === "en"
              ? `Breakdown chart: ${resolvedTotalLabel}`
              : `Biểu đồ cơ cấu: ${resolvedTotalLabel}`
          }
          onMouseLeave={() => setActiveIndex(null)}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--color-brand-100)"
            strokeWidth={strokeWidth}
          />
          {slices.map((slice, idx) => {
            const isHovered = activeIndex === idx;
            const dimmed = activeIndex !== null && !isHovered;
            return (
              <circle
                key={slice.id}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${Math.max(0, slice.dashLen - 2)} ${circumference}`}
                strokeDashoffset={slice.dashOffset}
                strokeLinecap="butt"
                opacity={dimmed ? 0.35 : 1}
                className="cursor-pointer transition-[opacity,stroke-width] duration-200"
                onMouseEnter={() => setActiveIndex(idx)}
              />
            );
          })}
        </svg>

        {/* Nhãn trung tâm */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="max-w-[116px] truncate text-[11px] font-medium text-ink-muted">
            {activeItem ? activeItem.label : resolvedTotalLabel}
          </span>
          <span className="mt-0.5 text-sm font-semibold tracking-tight text-ink-primary tabular-nums">
            {activeItem
              ? `${activeItem.percent.toFixed(1)}%`
              : formatMoney(totalDecimal, currency)}
          </span>
          {activeItem && (
            <span className="mt-0.5 max-w-[120px] truncate text-[11px] text-ink-secondary tabular-nums">
              {formatMoney(activeItem.amountDecimal, currency)}
            </span>
          )}
        </div>
      </div>

      {/* Chú giải tương tác */}
      <ul className="w-full min-w-0 flex-1 space-y-1.5">
        {slices.map((slice, idx) => {
          const isHovered = activeIndex === idx;
          return (
            <li
              key={slice.id}
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(null)}
              className={[
                "flex cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 transition-colors duration-150",
                isHovered ? "bg-shell shadow-2xs" : "hover:bg-shell/70",
              ].join(" ")}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                  aria-hidden="true"
                />
                <span className="truncate text-[13px] font-medium text-ink-primary">
                  {slice.label}
                </span>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <span className="text-[13px] font-semibold text-ink-primary">
                  {formatMoney(slice.amountDecimal, currency)}
                </span>
                <span className="ml-2 text-xs text-ink-muted">
                  {slice.percent.toFixed(1)}%
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
