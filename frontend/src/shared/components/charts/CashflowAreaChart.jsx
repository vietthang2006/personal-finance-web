import { useId, useState } from "react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";

function formatCompactTick(val, currency) {
  if (val === 0) return "0";
  const abs = Math.abs(val);
  if (currency === "VND") {
    if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}tỷ`;
    if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}tr`;
    if (abs >= 1_000) return `${Math.round(val / 1_000)}k`;
    return String(Math.round(val));
  }
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(val / 1_000).toFixed(1)}k`;
  return String(Math.round(val));
}

function buildSmoothPath(points) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Biểu đồ SVG dòng tiền Thu nhập vs Chi tiêu (hỗ trợ chế độ đường tích lũy & cột theo ngày).
 * Thuần trình bày — chỉ nhận chuỗi điểm dữ liệu đã tính toán sẵn.
 */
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
  const pad = { top: 18, right: 18, bottom: 34, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxRaw = data.reduce(
    (mx, d) => Math.max(mx, d.incomeValue, d.expenseValue),
    0
  );
  const maxY = maxRaw > 0 ? maxRaw * 1.14 : 1;

  const yTicks = [0, 0.33, 0.66, 1].map((ratio) => {
    const v = maxY * ratio;
    const y = pad.top + plotH - ratio * plotH;
    return { v, y };
  });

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

  const incomePath = buildSmoothPath(incomePoints);
  const expensePath = buildSmoothPath(expensePoints);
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
          <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
            <span className="size-2.5 rounded-full bg-income" aria-hidden="true" />
            <span>{isEn ? "Income" : "Thu nhập"}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
            <span className="size-2.5 rounded-full bg-brand-600" aria-hidden="true" />
            <span>{isEn ? "Expense" : "Chi tiêu"}</span>
          </span>
        </div>

        <div className="min-h-5 text-right tabular-nums" aria-live="polite">
          {activePoint ? (
            <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-full bg-shell px-3 py-1 text-xs shadow-2xs">
              <strong className="font-semibold text-ink-primary">
                {activePoint.fullLabel}
              </strong>
              <span className="font-semibold text-income">
                +{formatMoney(activePoint.incomeDecimal, currency)}
              </span>
              <span className="font-semibold text-brand-700">
                −{formatMoney(activePoint.expenseDecimal, currency)}
              </span>
            </span>
          ) : (
            <span className="text-ink-muted">
              {isEn
                ? "Hover over the chart to inspect daily totals"
                : "Di chuột lên biểu đồ để xem chi tiết từng ngày"}
            </span>
          )}
        </div>
      </div>

      {/* Khung SVG đáp ứng */}
      <div className="w-full overflow-hidden rounded-2xl bg-shell px-2 py-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[228px] w-full select-none sm:h-[248px]"
          role="img"
          aria-label="Biểu đồ dòng tiền thu nhập và chi tiêu trong tháng"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={`inc-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#059669" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id={`exp-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6C5CE7" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#6C5CE7" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Lưới ngang & nhãn trục Y */}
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
                {formatCompactTick(t.v, currency)}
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
              stroke="#C9C1F6"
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
                stroke="#046C4E"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={expensePath}
                fill="none"
                stroke="#6C5CE7"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {hoverIdx !== null && (
                <>
                  <circle
                    cx={incomePoints[hoverIdx].x}
                    cy={incomePoints[hoverIdx].y}
                    r="5"
                    fill="#FFFFFF"
                    stroke="#046C4E"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx={expensePoints[hoverIdx].x}
                    cy={expensePoints[hoverIdx].y}
                    r="5"
                    fill="#FFFFFF"
                    stroke="#6C5CE7"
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
                      rx={barW / 2}
                      fill="#046C4E"
                      opacity={hoverIdx === null || isHover ? 0.92 : 0.4}
                    />
                  )}
                  {expH > 0 && (
                    <rect
                      x={cx + 1}
                      y={yFor(d.expenseValue)}
                      width={barW}
                      height={Math.max(3, expH)}
                      rx={barW / 2}
                      fill="#6C5CE7"
                      opacity={hoverIdx === null || isHover ? 0.92 : 0.4}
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
                fill={hoverIdx === i ? "#14122B" : "#646082"}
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
