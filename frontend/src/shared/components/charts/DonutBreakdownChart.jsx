import { useState } from "react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney, formatPercent } from "@/shared/lib/formatMoney";

const DONUT_PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
];

/**
 * Biểu đồ cơ cấu tài chính:
 * - Khi có <= 2 danh mục: hiển thị thanh ngang tỷ trọng trực quan thay vì vòng tròn 1 lát 100% vô nghĩa.
 * - Khi có >= 3 danh mục: hiển thị vòng Donut SVG kèm chú giải đặt gần vòng tròn.
 */
export default function DonutBreakdownChart({
  items = [],
  totalDecimal = "0.00",
  totalLabel,
  currency = "VND",
  onSelectSlice = null,
}) {
  const { lang } = useI18n();
  const resolvedTotalLabel = totalLabel ?? (lang === "en" ? "Total" : "Tổng cộng");
  const [activeIndex, setActiveIndex] = useState(null);

  // Khi chỉ có 1–2 mục, dùng thanh ngang tỷ trọng rõ ràng hơn vòng Donut 100%
  if (items.length <= 2) {
    return (
      <div className="flex flex-1 flex-col justify-center gap-4">
        <div className="flex items-baseline justify-between border-b border-border-soft pb-3">
          <span className="text-[13px] font-medium text-ink-secondary">
            {resolvedTotalLabel}
          </span>
          <span className="text-lg font-bold text-ink-primary tabular-nums">
            {formatMoney(totalDecimal, currency, lang)}
          </span>
        </div>

        <ul className="space-y-4">
          {items.map((item, idx) => {
            const color = item.color ?? DONUT_PALETTE[idx % DONUT_PALETTE.length];
            const pct = Math.min(100, Math.max(0, Number(item.percent) || 0));
            return (
              <li
                key={item.id}
                onClick={onSelectSlice ? () => onSelectSlice(item) : undefined}
                className={[
                  "space-y-2 rounded-[10px] p-2 -mx-2 transition-colors",
                  onSelectSlice ? "cursor-pointer hover:bg-surface-2" : "",
                ].join(" ")}
              >
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-ink-primary">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-ink-primary tabular-nums">
                    {formatMoney(item.amountDecimal, currency, lang)}
                    <span className="ml-2 text-xs font-medium text-ink-secondary">
                      {formatPercent(pct, 1, lang)}
                    </span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-3">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{ width: `${pct}%`, backgroundColor: color }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const size = 180;
  const strokeWidth = 22;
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
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 sm:flex-row sm:items-center">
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
            stroke="var(--color-surface-3)"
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
                onClick={onSelectSlice ? () => onSelectSlice(slice) : undefined}
              />
            );
          })}
        </svg>

        {/* Nhãn trung tâm */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="max-w-[112px] truncate text-xs font-medium text-ink-secondary">
            {activeItem ? activeItem.label : resolvedTotalLabel}
          </span>
          <span className="mt-0.5 text-sm font-bold tracking-tight text-ink-primary tabular-nums">
            {activeItem
              ? formatPercent(activeItem.percent, 1, lang)
              : formatMoney(totalDecimal, currency, lang)}
          </span>
          {activeItem && (
            <span className="mt-0.5 max-w-[116px] truncate text-[11px] text-ink-secondary tabular-nums">
              {formatMoney(activeItem.amountDecimal, currency, lang)}
            </span>
          )}
        </div>
      </div>

      {/* Chú giải đặt sát vòng tròn */}
      <ul className="w-full min-w-0 flex-1 space-y-1">
        {slices.map((slice, idx) => {
          const isHovered = activeIndex === idx;
          return (
            <li
              key={slice.id}
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(null)}
              onClick={onSelectSlice ? () => onSelectSlice(slice) : undefined}
              className={[
                "flex cursor-pointer items-center justify-between gap-2 rounded-[10px] border px-2.5 py-1.5 transition-colors duration-150",
                isHovered
                  ? "border-border-strong bg-surface-2"
                  : "border-transparent hover:border-border-soft hover:bg-surface-2/70",
              ].join(" ")}
            >
              <div className="flex min-w-0 items-center gap-2">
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
                  {formatMoney(slice.amountDecimal, currency, lang)}
                </span>
                <span className="ml-1.5 text-xs text-ink-secondary">
                  {formatPercent(slice.percent, 1, lang)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
