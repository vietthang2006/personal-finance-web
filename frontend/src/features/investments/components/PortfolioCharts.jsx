import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, TrendingUp } from "lucide-react";
import { Badge, Card } from "@/shared/components";
import { formatCompactNumber, formatMoney } from "@/shared/lib/formatMoney";

const CHART_COLORS = [
  "var(--color-brand)",
  "#6F9FCE",
  "#D6A34A",
  "#9A82BD",
  "#D77F79",
  "#65A6A0",
];

const ASSET_LABELS = {
  term_deposit: { vi: "Sổ tiết kiệm", en: "Term deposit" },
  gold: { vi: "Vàng", en: "Gold" },
  stock: { vi: "Cổ phiếu", en: "Stock" },
  fund: { vi: "Quỹ / ETF", en: "Fund / ETF" },
};

function parseIsoParts(raw) {
  if (!raw || typeof raw !== "string") return null;
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return { y: match[1], m: match[2], d: match[3] };
}

function formatTickDate(raw, multiYear) {
  const parts = parseIsoParts(raw);
  if (!parts) return raw || "";
  return multiYear
    ? `${parts.d}/${parts.m}/${parts.y.slice(2)}`
    : `${parts.d}/${parts.m}`;
}

function formatFullDate(raw) {
  const parts = parseIsoParts(raw);
  if (!parts) return raw || "";
  return `${parts.d}/${parts.m}/${parts.y}`;
}

/**
 * Interactive SVG line chart comparing Total Value (solid) vs Cost Basis (dashed).
 * Used for both Portfolio History and single Holding History.
 */
export function ValueVsCostLineChart({
  points = [],
  currency = "VND",
  isEn = false,
  height = 220,
  valueKey = "total_value",
  costKey = "total_cost_basis",
  pnlKey = "unrealized_pnl",
  showCostLine = true,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!points || points.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-[12px] border border-dashed border-border text-xs text-ink-muted">
        {isEn
          ? "Not enough history data for this period."
          : "Chưa đủ dữ liệu lịch sử trong kỳ này."}
      </div>
    );
  }

  const width = 640;
  const padL = 56;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const firstParts = parseIsoParts(points[0].as_of_date || points[0].price_date);
  const lastParts = parseIsoParts(
    points[points.length - 1].as_of_date || points[points.length - 1].price_date,
  );
  const multiYear = Boolean(firstParts && lastParts && firstParts.y !== lastParts.y);

  // Pick 5–6 evenly spaced tick indices along the X-axis
  const tickCount = Math.min(points.length, 6);
  const tickIndices =
    points.length <= 6
      ? points.map((_, i) => i)
      : Array.from({ length: tickCount }, (_, k) =>
          Math.round((k / (tickCount - 1)) * (points.length - 1)),
        );

  const vals = points.flatMap((p) => {
    const v = Number(p[valueKey] ?? 0);
    const c = showCostLine ? Number(p[costKey] ?? 0) : v;
    return [v, c];
  });
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const padding = Math.max((rawMax - rawMin) * 0.12, rawMax * 0.02, 1000);
  const minV = Math.max(0, rawMin - padding);
  const maxV = rawMax + padding;
  const range = Math.max(1, maxV - minV);

  const toX = (i) =>
    points.length === 1
      ? padL + plotW / 2
      : padL + (i / (points.length - 1)) * plotW;
  const toY = (v) => padT + (1 - (v - minV) / range) * plotH;

  const valPath = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(Number(p[valueKey] ?? 0)).toFixed(1)}`,
    )
    .join(" ");

  const areaPath =
    points.length >= 2
      ? `${valPath} L ${toX(points.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${toX(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const costPath = showCostLine
    ? points
        .map(
          (p, i) =>
            `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(Number(p[costKey] ?? 0)).toFixed(1)}`,
        )
        .join(" ")
    : "";

  const activePoint =
    hoverIdx !== null && points[hoverIdx] ? points[hoverIdx] : null;
  const activeX = activePoint ? toX(hoverIdx) : 0;
  const activeY = activePoint ? toY(Number(activePoint[valueKey] ?? 0)) : 0;
  const activePnl = activePoint
    ? Number(
        activePoint[pnlKey] ??
          Number(activePoint[valueKey] ?? 0) - Number(activePoint[costKey] ?? 0),
      )
    : 0;

  function handleMouseMove(e) {
    if (points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padL, Math.min(width - padR, relX));
    const idx =
      points.length === 1
        ? 0
        : Math.round(((clamped - padL) / plotW) * (points.length - 1));
    setHoverIdx(Math.max(0, Math.min(points.length - 1, idx)));
  }

  const gradId = `finp-val-grad-${height}-${valueKey}`;

  return (
    <div className="space-y-2">
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((t) => {
            const y = padT + t * plotH;
            const v = maxV - t * (maxV - minV);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y}
                  y2={y}
                  stroke="var(--color-border-soft)"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="var(--color-ink-muted)"
                  className="font-technical text-[10px]"
                >
                  {formatCompactNumber(v)}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}

          {showCostLine && costPath && (
            <path
              d={costPath}
              fill="none"
              stroke="var(--color-ink-muted)"
              strokeWidth={1.6}
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
          )}

          {valPath && (
            <path
              d={valPath}
              fill="none"
              stroke="var(--color-brand)"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {points.length === 1 && (
            <circle
              cx={toX(0)}
              cy={toY(Number(points[0][valueKey] ?? 0))}
              r={4.5}
              fill="var(--color-brand)"
            />
          )}

          {/* Crosshair + Active dot */}
          {activePoint && (
            <g>
              <line
                x1={activeX}
                x2={activeX}
                y1={padT}
                y2={padT + plotH}
                stroke="var(--color-border-strong)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <circle
                cx={activeX}
                cy={activeY}
                r={4.5}
                fill="var(--color-brand)"
                stroke="var(--color-surface)"
                strokeWidth={2}
              />
              {showCostLine && (
                <circle
                  cx={activeX}
                  cy={toY(Number(activePoint[costKey] ?? 0))}
                  r={3.5}
                  fill="var(--color-ink-muted)"
                  stroke="var(--color-surface)"
                  strokeWidth={1.5}
                />
              )}
            </g>
          )}

          {/* X-axis baseline */}
          <line
            x1={padL}
            x2={width - padR}
            y1={padT + plotH}
            y2={padT + plotH}
            stroke="var(--color-border-strong)"
            strokeWidth={1}
          />

          {/* Evenly spaced date ticks & subtle vertical dashed gridlines */}
          {tickIndices.map((idx, pos) => {
            const tx = toX(idx);
            const rawDate = points[idx].as_of_date || points[idx].price_date;
            const anchor =
              points.length === 1
                ? "middle"
                : pos === 0
                  ? "start"
                  : pos === tickIndices.length - 1
                    ? "end"
                    : "middle";
            return (
              <g key={`${idx}-${rawDate}`}>
                {pos > 0 && pos < tickIndices.length - 1 && (
                  <line
                    x1={tx}
                    x2={tx}
                    y1={padT}
                    y2={padT + plotH}
                    stroke="var(--color-border-soft)"
                    strokeDasharray="2 4"
                    opacity="0.7"
                  />
                )}
                <line
                  x1={tx}
                  x2={tx}
                  y1={padT + plotH}
                  y2={padT + plotH + 4}
                  stroke="var(--color-border-strong)"
                  strokeWidth={1}
                />
                <text
                  x={tx}
                  y={height - 10}
                  textAnchor={anchor}
                  fill="var(--color-ink-muted)"
                  className="font-technical text-[10px]"
                >
                  {formatTickDate(rawDate, multiYear)}
                </text>
              </g>
            );
          })}
        </svg>

        {activePoint && (
          <div
            className="pointer-events-none absolute top-1 z-10 min-w-[168px] rounded-[10px] border border-border bg-surface/95 px-3 py-2 text-[11px] shadow-popover backdrop-blur-xs"
            style={{
              left: activeX > width * 0.62 ? undefined : `${Math.min(72, (activeX / width) * 100 + 2)}%`,
              right: activeX > width * 0.62 ? `${Math.min(72, ((width - activeX) / width) * 100 + 2)}%` : undefined,
            }}
          >
            <p className="mb-1 font-technical font-semibold text-ink-primary">
              {formatFullDate(activePoint.as_of_date || activePoint.price_date)}
            </p>
            <div className="flex items-center justify-between gap-3">
              <span className="text-ink-muted">
                {isEn ? "Value" : "Giá trị"}:
              </span>
              <span className="font-semibold text-ink-primary tabular-nums">
                {formatMoney(activePoint[valueKey] ?? 0, currency)}
              </span>
            </div>
            {showCostLine && (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-ink-muted">
                    {isEn ? "Cost basis" : "Giá vốn"}:
                  </span>
                  <span className="text-ink-secondary tabular-nums">
                    {formatMoney(activePoint[costKey] ?? 0, currency)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-3 border-t border-border-soft pt-1">
                  <span className="text-ink-muted">P&L:</span>
                  <span
                    className={[
                      "font-semibold tabular-nums",
                      activePnl >= 0 ? "text-income" : "text-expense",
                    ].join(" ")}
                  >
                    {activePnl >= 0 ? "+" : ""}
                    {formatMoney(activePnl, currency)}
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {showCostLine && (
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-brand" />
            <span>{isEn ? "Current value" : "Giá trị hiện tại"}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-ink-muted" />
            <span>{isEn ? "Cost basis" : "Giá vốn"}</span>
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Donut chart displaying portfolio allocation by asset type from summary.allocation.
 */
export function AllocationDonutCard({ allocation, currency = "VND", isEn = false }) {
  const items = Array.isArray(allocation)
    ? allocation.map((item, idx) => ({
        key: item.asset_type || item.label || String(idx),
        label:
          ASSET_LABELS[item.asset_type]?.[isEn ? "en" : "vi"] ||
          item.label ||
          item.asset_type,
        value: Number(item.value ?? item.amount ?? item.current_value ?? 0),
        pct: Number(item.weight_pct ?? item.percent ?? item.percentage ?? 0),
        color: CHART_COLORS[idx % CHART_COLORS.length],
      }))
    : allocation && typeof allocation === "object"
      ? Object.entries(allocation).map(([key, val], idx) => ({
          key,
          label: ASSET_LABELS[key]?.[isEn ? "en" : "vi"] || key,
          value: Number(
            typeof val === "object"
              ? val.value ?? val.amount ?? val.current_value ?? 0
              : val,
          ),
          pct: Number(
            typeof val === "object"
              ? val.weight_pct ?? val.percent ?? val.percentage ?? 0
              : 0,
          ),
          color: CHART_COLORS[idx % CHART_COLORS.length],
        }))
      : [];

  const total = items.reduce((sum, x) => sum + Math.max(0, x.value), 0);
  const normalized = items
    .filter((x) => x.value > 0)
    .map((x) => ({
      ...x,
      pct: x.pct > 0 ? x.pct : total > 0 ? (x.value / total) * 100 : 0,
    }));

  const radius = 56;
  const stroke = 18;
  const circumference = 2 * Math.PI * radius;

  const segments = normalized.reduce((acc, item) => {
    const startOffset = acc.offset;
    const dash = (item.pct / 100) * circumference;
    acc.items.push({ ...item, dash, startOffset });
    acc.offset += dash;
    return acc;
  }, { offset: 0, items: [] }).items;

  return (
    <Card padding="md" className="flex flex-col justify-between space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-card-title text-ink-primary">
          {isEn ? "Asset Allocation" : "Phân bổ tài sản"}
        </h3>
        <span className="font-technical text-[11px] text-ink-muted">
          {normalized.length} {isEn ? "classes" : "nhóm"}
        </span>
      </div>

      {normalized.length === 0 ? (
        <div className="flex h-36 items-center justify-center rounded-[12px] border border-dashed border-border text-xs text-ink-muted">
          {isEn ? "No assets to allocate yet." : "Chưa có tài sản để phân bổ."}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <div className="relative shrink-0">
            <svg width="148" height="148" viewBox="0 0 148 148">
              <circle
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke="var(--color-border-soft)"
                strokeWidth={stroke}
              />
              {segments.map((seg) => (
                <circle
                  key={seg.key}
                  cx="74"
                  cy="74"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${seg.dash} ${circumference}`}
                  strokeDashoffset={-seg.startOffset}
                  transform="rotate(-90 74 74)"
                  strokeLinecap="butt"
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] text-ink-muted">
                {isEn ? "Total" : "Tổng"}
              </span>
              <span className="font-technical text-xs font-semibold text-ink-primary">
                {formatCompactNumber(total)}
              </span>
            </div>
          </div>

          <div className="w-full space-y-2.5">
            {segments.map((seg) => (
              <div
                key={seg.key}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate text-ink-primary">{seg.label}</span>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <span className="font-semibold text-ink-primary">
                    {seg.pct.toFixed(1)}%
                  </span>
                  <span className="ml-1.5 text-[11px] text-ink-muted">
                    {formatCompactNumber(seg.value)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {currency && <span className="sr-only">{currency}</span>}
    </Card>
  );
}

/**
 * Top Movers card showing top gaining/losing holdings by VND.
 */
export function TopMoversCard({
  movers = [],
  currency = "VND",
  isEn = false,
  onSelectHolding,
}) {
  const list = Array.isArray(movers) ? movers : [];

  return (
    <Card padding="md" className="flex flex-col space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-card-title text-ink-primary">
          {isEn ? "Top Movers" : "Biến động nổi bật"}
        </h3>
        <Badge variant="neutral" size="sm">
          <TrendingUp className="size-3" />
          <span>{isEn ? "By P&L" : "Theo VND"}</span>
        </Badge>
      </div>

      {list.length === 0 ? (
        <div className="flex h-36 items-center justify-center rounded-[12px] border border-dashed border-border text-xs text-ink-muted">
          {isEn
            ? "No price movements recorded yet."
            : "Chưa có biến động lãi/lỗ đáng chú ý."}
        </div>
      ) : (
        <div className="divide-y divide-border-soft">
          {list.slice(0, 5).map((m, idx) => {
            const pnl = Number(m.unrealized_pnl ?? m.pnl ?? m.change_amount ?? 0);
            const pct = Number(m.unrealized_pnl_pct ?? m.pnl_pct ?? m.change_pct ?? 0);
            const positive = pnl >= 0;
            const id = m.holding_id || m.id;
            return (
              <button
                key={id || m.symbol || idx}
                type="button"
                onClick={() => id && onSelectHolding?.(id)}
                className={[
                  "flex w-full items-center justify-between gap-3 py-2.5 text-left text-xs transition-colors",
                  id ? "cursor-pointer hover:bg-surface-2/60 rounded-[8px] px-2 -mx-2" : "",
                ].join(" ")}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={[
                      "flex size-7 shrink-0 items-center justify-center rounded-[8px]",
                      positive
                        ? "bg-income-bg text-income"
                        : "bg-expense-bg text-expense",
                    ].join(" ")}
                  >
                    {positive ? (
                      <ArrowUpRight className="size-3.5" />
                    ) : (
                      <ArrowDownRight className="size-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink-primary">
                      {m.name || m.symbol}
                    </p>
                    <p className="font-technical text-[11px] text-ink-muted">
                      {m.symbol || ASSET_LABELS[m.asset_type]?.[isEn ? "en" : "vi"] || ""}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p
                    className={[
                      "font-semibold",
                      positive ? "text-income" : "text-expense",
                    ].join(" ")}
                  >
                    {positive ? "+" : ""}
                    {formatMoney(pnl, m.currency_code || currency)}
                  </p>
                  <p className="text-[10.5px] text-ink-muted">
                    {positive ? "+" : ""}
                    {pct.toFixed(1)}%
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}
