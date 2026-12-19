import { useState } from "react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatCompactNumber, formatMoney } from "@/shared/lib/formatMoney";

function computeNiceScale(maxRaw, tickCount = 4) {
  if (!Number.isFinite(maxRaw) || maxRaw <= 0) {
    return { maxY: 1, ticks: [0, 0.5, 1] };
  }
  const rawStep = maxRaw / (tickCount - 1);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;

  let niceNormalized = 10;
  if (normalized <= 1) niceNormalized = 1;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 2.5) niceNormalized = 2.5;
  else if (normalized <= 5) niceNormalized = 5;

  const step = niceNormalized * magnitude;
  const maxY = Math.ceil(maxRaw / step) * step;
  const steps = Math.max(2, Math.round(maxY / step));
  const ticks = [];
  for (let i = 0; i <= steps; i += 1) {
    ticks.push(i * step);
  }
  return { maxY, ticks };
}

/**
 * Reusable Grouped / Stacked Bar Chart for Cash Flow, Spending Trend, or Income Trend.
 * Supports period selection drill-down via onSelectBucket(bucket).
 */
export default function CashFlowBarChart({
  data = [],
  currency = "VND",
  mode = "grouped", // "grouped" | "stacked"
  series = "both", // "both" | "expense" | "income"
  selectedKey = null,
  onSelectBucket = null,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [hoverIdx, setHoverIdx] = useState(null);

  const width = 760;
  const height = 280;
  const pad = { top: 20, right: 18, bottom: 38, left: 62 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const baselineY = pad.top + plotH;

  const showIncome = series === "both" || series === "income";
  const showExpense = series === "both" || series === "expense";

  const maxRaw = data.reduce((mx, d) => {
    if (series === "both" && mode === "stacked") {
      return Math.max(mx, (d.incomeValue || 0) + (d.expenseValue || 0));
    }
    return Math.max(
      mx,
      showIncome ? d.incomeValue || 0 : 0,
      showExpense ? d.expenseValue || 0 : 0
    );
  }, 0);

  const { maxY, ticks } = computeNiceScale(maxRaw, 4);
  const yTicks = ticks.map((v) => ({
    v,
    y: pad.top + plotH - (v / maxY) * plotH,
  }));

  const count = data.length;
  const slotW = count > 0 ? plotW / count : plotW;
  const xCenter = (i) => pad.left + slotW * i + slotW / 2;
  const hFor = (val) => (Math.max(0, val) / maxY) * plotH;

  const singleBarW = Math.min(34, Math.max(8, slotW * 0.56));
  const groupedBarW = Math.min(18, Math.max(5, slotW * 0.34));
  const labelStep = count > 24 ? 5 : count > 14 ? 3 : count > 9 ? 2 : 1;

  const activePoint = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="space-y-3">
      {/* Legend & Hover Tooltip Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          {showIncome && (
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
              <span className="size-2.5 rounded-full bg-income" aria-hidden="true" />
              <span>{isEn ? "Income" : "Thu nhập"}</span>
            </span>
          )}
          {showExpense && (
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
              <span className="size-2.5 rounded-full bg-expense" aria-hidden="true" />
              <span>{isEn ? "Expenses" : "Chi tiêu"}</span>
            </span>
          )}
        </div>

        <div className="min-h-6 text-right tabular-nums" aria-live="polite">
          {activePoint ? (
            <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-[8px] border border-border bg-surface-2 px-3 py-1 text-xs">
              <strong className="font-semibold text-ink-primary">
                {activePoint.fullLabel || activePoint.label}
              </strong>
              {showIncome && (
                <span className="font-semibold text-income">
                  +{formatMoney(activePoint.incomeDecimal, currency, lang)}
                </span>
              )}
              {showExpense && (
                <span className="font-semibold text-expense">
                  −{formatMoney(activePoint.expenseDecimal, currency, lang)}
                </span>
              )}
              {series === "both" && (
                <span className="font-semibold text-ink-primary">
                  {isEn ? "Net:" : "Ròng:"}{" "}
                  {Number(activePoint.netDecimal) > 0 ? "+" : ""}
                  {formatMoney(activePoint.netDecimal, currency, lang)}
                </span>
              )}
            </span>
          ) : (
            <span className="text-xs text-ink-muted">
              {onSelectBucket
                ? isEn
                  ? "Hover to inspect · Click a bar to filter transactions"
                  : "Di chuột để xem · Nhấn cột để lọc giao dịch"
                : isEn
                  ? "Hover over a bar to inspect details"
                  : "Di chuột lên cột để xem chi tiết"}
            </span>
          )}
        </div>
      </div>

      {/* Responsive SVG */}
      <div className="w-full overflow-hidden rounded-[12px] border border-border-soft bg-surface-2/50 px-2 py-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[240px] w-full select-none sm:h-[280px]"
          role="img"
          aria-label={isEn ? "Cashflow bar chart" : "Biểu đồ cột dòng tiền"}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal gridlines & Y labels */}
          {yTicks.map((t, idx) => (
            <g key={idx}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={t.y}
                y2={t.y}
                stroke="var(--color-border-soft)"
                strokeDasharray={idx === 0 ? undefined : "4 4"}
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={t.y + 4}
                textAnchor="end"
                fill="var(--color-ink-muted)"
                fontSize="11"
                className="tabular-nums"
              >
                {formatCompactNumber(t.v, lang)}
              </text>
            </g>
          ))}

          {/* Bars */}
          {data.map((d, i) => {
            const cx = xCenter(i);
            const isSelected = selectedKey !== null && selectedKey === d.key;
            const isHovered = hoverIdx === i;
            const dimmed =
              (selectedKey !== null && !isSelected) ||
              (selectedKey === null && hoverIdx !== null && !isHovered);

            const incH = showIncome ? hFor(d.incomeValue) : 0;
            const expH = showExpense ? hFor(d.expenseValue) : 0;

            return (
              <g
                key={d.key}
                className={onSelectBucket ? "cursor-pointer" : undefined}
                onMouseEnter={() => setHoverIdx(i)}
                onClick={onSelectBucket ? () => onSelectBucket(d) : undefined}
              >
                {/* Selection / hover highlight column */}
                {(isSelected || isHovered) && (
                  <rect
                    x={pad.left + slotW * i + 2}
                    y={pad.top}
                    width={Math.max(4, slotW - 4)}
                    height={plotH}
                    rx={6}
                    fill={
                      isSelected
                        ? "var(--color-brand-soft)"
                        : "var(--color-surface-3)"
                    }
                    opacity={isSelected ? 0.65 : 0.45}
                  />
                )}

                {series === "both" && mode === "stacked" ? (
                  <>
                    {expH > 0 && (
                      <rect
                        x={cx - singleBarW / 2}
                        y={baselineY - expH}
                        width={singleBarW}
                        height={Math.max(2, expH)}
                        rx={3}
                        fill="var(--color-expense)"
                        opacity={dimmed ? 0.35 : 0.92}
                      />
                    )}
                    {incH > 0 && (
                      <rect
                        x={cx - singleBarW / 2}
                        y={baselineY - expH - incH}
                        width={singleBarW}
                        height={Math.max(2, incH)}
                        rx={3}
                        fill="var(--color-income)"
                        opacity={dimmed ? 0.35 : 0.92}
                      />
                    )}
                  </>
                ) : series === "both" ? (
                  <>
                    {incH > 0 && (
                      <rect
                        x={cx - groupedBarW - 1.5}
                        y={baselineY - incH}
                        width={groupedBarW}
                        height={Math.max(2, incH)}
                        rx={3}
                        fill="var(--color-income)"
                        opacity={dimmed ? 0.35 : 0.92}
                      />
                    )}
                    {expH > 0 && (
                      <rect
                        x={cx + 1.5}
                        y={baselineY - expH}
                        width={groupedBarW}
                        height={Math.max(2, expH)}
                        rx={3}
                        fill="var(--color-expense)"
                        opacity={dimmed ? 0.35 : 0.92}
                      />
                    )}
                  </>
                ) : (
                  (incH > 0 || expH > 0) && (
                    <rect
                      x={cx - singleBarW / 2}
                      y={baselineY - (showIncome ? incH : expH)}
                      width={singleBarW}
                      height={Math.max(2, showIncome ? incH : expH)}
                      rx={4}
                      fill={showIncome ? "var(--color-income)" : "var(--color-expense)"}
                      opacity={dimmed ? 0.35 : 0.92}
                    />
                  )
                )}

                {/* Invisible full-height hit target */}
                <rect
                  x={pad.left + slotW * i}
                  y={pad.top}
                  width={slotW}
                  height={plotH}
                  fill="transparent"
                />
              </g>
            );
          })}

          {/* X-axis labels */}
          {data.map((d, i) => {
            const showLabel =
              i === 0 ||
              i === count - 1 ||
              i % labelStep === 0 ||
              selectedKey === d.key;
            if (!showLabel) return null;
            const active = hoverIdx === i || selectedKey === d.key;
            return (
              <text
                key={`x-${d.key}`}
                x={xCenter(i)}
                y={height - 12}
                textAnchor="middle"
                fill={active ? "var(--color-ink-primary)" : "var(--color-ink-muted)"}
                fontWeight={active ? "600" : "400"}
                fontSize="11"
                className="tabular-nums"
              >
                {d.label}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
