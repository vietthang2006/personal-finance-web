import { useId, useState } from "react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatCompactNumber, formatMoney } from "@/shared/lib/formatMoney";

/**
 * Tính các mốc trục Y chia đều, đẹp mắt (ví dụ: 0, 10M, 20M, 30M thay vì 0 / 8.8 / 18 / 27).
 */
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
 * Đường gấp khúc dạng bậc thang (Step Line) cho dữ liệu tích lũy rời rạc theo ngày,
 * tránh cảm giác số tiền tăng dần giả tạo giữa các ngày không có giao dịch.
 */
function buildStepPath(points) {
  if (points.length === 0) return "";
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    d += ` H ${points[i].x.toFixed(1)} V ${points[i].y.toFixed(1)}`;
  }
  return d;
}

export default function CashflowAreaChart({
  data = [],
  mode = "cumulative", // "cumulative" | "daily"
  currency = "VND",
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const uid = useId().replace(/:/g, "");
  const [hoverIdx, setHoverIdx] = useState(null);

  const width = 680;
  const height = 248;
  const pad = { top: 18, right: 18, bottom: 34, left: 60 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxRaw = data.reduce(
    (mx, d) => Math.max(mx, d.incomeValue, d.expenseValue),
    0
  );
  const { maxY, ticks } = computeNiceScale(maxRaw, 4);

  const yTicks = ticks.map((v) => ({
    v,
    y: pad.top + plotH - (v / maxY) * plotH,
  }));

  const count = data.length;
  const xFor = (i) => {
    if (count <= 1) return pad.left + plotW / 2;
    if (mode === "daily") {
      const slot = plotW / count;
      return pad.left + slot * i + slot / 2;
    }
    return pad.left + (i / (count - 1)) * plotW;
  };
  const yFor = (val) => pad.top + plotH - (Math.max(0, val) / maxY) * plotH;

  const incomePoints = data.map((d, i) => ({ x: xFor(i), y: yFor(d.incomeValue) }));
  const expensePoints = data.map((d, i) => ({ x: xFor(i), y: yFor(d.expenseValue) }));

  const incomePath = buildStepPath(incomePoints);
  const expensePath = buildStepPath(expensePoints);
  const baselineY = pad.top + plotH;

  const incomeArea =
    incomePoints.length > 0
      ? `${incomePath} L ${incomePoints[incomePoints.length - 1].x.toFixed(1)} ${baselineY} L ${incomePoints[0].x.toFixed(1)} ${baselineY} Z`
      : "";
  const expenseArea =
    expensePoints.length > 0
      ? `${expensePath} L ${expensePoints[expensePoints.length - 1].x.toFixed(1)} ${baselineY} L ${expensePoints[0].x.toFixed(1)} ${baselineY} Z`
      : "";

  const labelStep = count > 18 ? 4 : count > 10 ? 2 : 1;
  const activePoint = hoverIdx !== null ? data[hoverIdx] : null;
  const slotW = count > 0 ? plotW / count : plotW;
  const barW = Math.min(12, Math.max(4, slotW * 0.34));

  return (
    <div className="relative flex flex-1 flex-col justify-between gap-3">
      {/* Thanh chú thích + giá trị đang rê chuột */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2 font-medium text-ink-secondary">
            <span className="h-0.5 w-4 bg-income" aria-hidden="true" />
            <span>{isEn ? "Income" : "Thu nhập"}</span>
          </span>
          <span className="inline-flex items-center gap-2 font-medium text-ink-secondary">
            <span
              className="h-0.5 w-4 border-t-2 border-dashed border-expense"
              aria-hidden="true"
            />
            <span>{isEn ? "Expense" : "Chi tiêu"}</span>
          </span>
        </div>

        <div className="min-h-5 text-right tabular-nums" aria-live="polite">
          {activePoint ? (
            <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-none border border-border bg-shell px-3 py-1 text-xs shadow-2xs">
              <strong className="font-semibold text-ink-primary">
                {activePoint.fullLabel}
              </strong>
              <span className="font-semibold text-income">
                +{formatMoney(activePoint.incomeDecimal, currency, lang)}
              </span>
              <span className="font-semibold text-expense">
                −{formatMoney(activePoint.expenseDecimal, currency, lang)}
              </span>
            </span>
          ) : (
            <span className="text-[13px] text-ink-muted">
              {isEn
                ? "Hover over the chart to inspect daily totals"
                : "Di chuột lên biểu đồ để xem chi tiết từng ngày"}
            </span>
          )}
        </div>
      </div>

      {/* Khung SVG đáp ứng vuông sắc cạnh */}
      <div className="w-full overflow-hidden rounded-none border border-border-soft bg-shell px-2 py-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[228px] w-full select-none sm:h-[248px]"
          role="img"
          aria-label={
            isEn
              ? "Monthly income and expense cashflow chart"
              : "Biểu đồ dòng tiền thu nhập và chi tiêu trong tháng"
          }
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={`inc-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#15C992" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#15C992" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id={`exp-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Lưới ngang & nhãn trục Y chia đều chuẩn Intl compact theo locale */}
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

          {/* Đường gióng dọc khi hover */}
          {hoverIdx !== null && (
            <line
              x1={xFor(hoverIdx)}
              x2={xFor(hoverIdx)}
              y1={pad.top}
              y2={baselineY}
              stroke="var(--color-brand-400)"
              strokeDasharray="3 3"
              strokeWidth="1.5"
            />
          )}

          {mode === "cumulative" ? (
            <>
              <path d={incomeArea} fill={`url(#inc-grad-${uid})`} />
              <path d={expenseArea} fill={`url(#exp-grad-${uid})`} />

              <path
                d={incomePath}
                fill="none"
                stroke="var(--color-income)"
                strokeWidth="2.5"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
              <path
                d={expensePath}
                fill="none"
                stroke="var(--color-expense)"
                strokeWidth="2.5"
                strokeDasharray="6 3"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              />

              {hoverIdx !== null && (
                <>
                  <circle
                    cx={incomePoints[hoverIdx].x}
                    cy={incomePoints[hoverIdx].y}
                    r="5"
                    fill="var(--color-shell)"
                    stroke="var(--color-income)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx={expensePoints[hoverIdx].x}
                    cy={expensePoints[hoverIdx].y}
                    r="4.5"
                    fill="var(--color-shell)"
                    stroke="var(--color-expense)"
                    strokeWidth="2.5"
                  />
                </>
              )}
            </>
          ) : (
            data.map((d, i) => {
              const cx = xFor(i);
              const incH = Math.max(0, baselineY - yFor(d.incomeValue));
              const expH = Math.max(0, baselineY - yFor(d.expenseValue));
              const isHover = hoverIdx === i;
              return (
                <g key={d.dateKey}>
                  {incH > 0 && (
                    <rect
                      x={cx - barW - 1}
                      y={yFor(d.incomeValue)}
                      width={barW}
                      height={Math.max(3, incH)}
                      rx={0}
                      fill="var(--color-income)"
                      opacity={hoverIdx === null || isHover ? 0.94 : 0.38}
                    />
                  )}
                  {expH > 0 && (
                    <rect
                      x={cx + 1}
                      y={yFor(d.expenseValue)}
                      width={barW}
                      height={Math.max(3, expH)}
                      rx={0}
                      fill="var(--color-expense)"
                      opacity={hoverIdx === null || isHover ? 0.94 : 0.38}
                    />
                  )}
                </g>
              );
            })
          )}

          {/* Nhãn trục X */}
          {data.map((d, i) => {
            const showLabel = i === 0 || i === count - 1 || i % labelStep === 0;
            if (!showLabel) return null;
            return (
              <text
                key={`x-${d.dateKey}`}
                x={xFor(i)}
                y={height - 10}
                textAnchor="middle"
                fill={hoverIdx === i ? "var(--color-ink-primary)" : "var(--color-ink-muted)"}
                fontWeight={hoverIdx === i ? "600" : "400"}
                fontSize="11"
                className="tabular-nums"
              >
                {d.shortLabel}
              </text>
            );
          })}

          {/* Vùng tương tác hover từng ngày */}
          {data.map((d, i) => {
            const cx = xFor(i);
            const hitW = count > 1 ? plotW / count : plotW;
            return (
              <rect
                key={`hit-${d.dateKey}`}
                x={Math.max(pad.left, cx - hitW / 2)}
                y={pad.top}
                width={hitW}
                height={plotH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onFocus={() => setHoverIdx(i)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
