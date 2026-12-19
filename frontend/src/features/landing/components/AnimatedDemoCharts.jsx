import { useMemo } from "react";
import { motion } from "motion/react";
import { FINP_EASE, VIEWPORT_ONCE } from "../motionPresets";
import {
  SHOWCASE_INCOME_EXPENSE,
  SHOWCASE_NET_WORTH_SERIES,
  SHOWCASE_SANKEY_SUMMARY,
  SHOWCASE_SPENDING_DONUT,
} from "../demoShowcaseData";

/**
 * 1. Animated Net Worth Line/Area Chart (pathLength draw-in once on reveal)
 */
export function AnimatedNetWorthChart({
  data = SHOWCASE_NET_WORTH_SERIES,
  height = 190,
  compact = false,
}) {
  const width = 560;
  const padX = compact ? 14 : 24;
  const padY = compact ? 16 : 22;

  const { linePath, areaPath, points, minV, maxV } = useMemo(() => {
    const vals = data.map((d) => d.value);
    const min = Math.floor(Math.min(...vals) - 3);
    const max = Math.ceil(Math.max(...vals) + 2);
    const range = Math.max(1, max - min);
    const stepX = (width - padX * 2) / Math.max(1, data.length - 1);

    const pts = data.map((d, i) => ({
      ...d,
      x: padX + i * stepX,
      y: padY + (1 - (d.value - min) / range) * (height - padY * 2),
    }));

    const line = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");

    const baselineY = height - padY;
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

    return { linePath: line, areaPath: area, points: pts, minV: min, maxV: max };
  }, [data, height, padX, padY]);

  const last = points[points.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full overflow-visible"
      role="img"
      aria-label="Biểu đồ tài sản ròng minh họa"
    >
      <defs>
        <linearGradient id="finp-demo-nw-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.24" />
          <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Subtle horizontal gridlines */}
      {[0, 0.5, 1].map((t) => {
        const y = padY + t * (height - padY * 2);
        const valLabel = `${Math.round(maxV - t * (maxV - minV))} Tr`;
        return (
          <g key={t}>
            <line
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="var(--color-border-soft)"
              strokeDasharray={t === 1 ? undefined : "3 3"}
            />
            {!compact && (
              <text
                x={padX}
                y={y - 5}
                fill="var(--color-ink-muted)"
                className="font-technical text-[10px]"
              >
                {valLabel}
              </text>
            )}
          </g>
        );
      })}

      {/* Animated Area Fill */}
      <motion.path
        d={areaPath}
        fill="url(#finp-demo-nw-fill)"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={VIEWPORT_ONCE}
        transition={{ duration: 0.7, delay: 0.35, ease: FINP_EASE }}
      />

      {/* Animated Line Stroke */}
      <motion.path
        d={linePath}
        fill="none"
        stroke="var(--color-brand)"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={VIEWPORT_ONCE}
        transition={{ duration: 1.05, ease: FINP_EASE }}
      />

      {/* End Highlight Point */}
      {last && (
        <motion.g
          initial={{ scale: 0, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.32, delay: 0.92, ease: FINP_EASE }}
          style={{ transformOrigin: `${last.x}px ${last.y}px` }}
        >
          <circle
            cx={last.x}
            cy={last.y}
            r={7}
            fill="var(--color-brand)"
            fillOpacity={0.18}
          />
          <circle
            cx={last.x}
            cy={last.y}
            r={3.5}
            fill="var(--color-brand)"
            stroke="var(--color-surface-1)"
            strokeWidth={1.5}
          />
        </motion.g>
      )}

      {/* X labels */}
      {!compact &&
        points
          .filter((_, idx) => idx === 0 || idx === 3 || idx === 6 || idx === points.length - 1)
          .map((p) => (
            <text
              key={p.label}
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              fill="var(--color-ink-muted)"
              className="font-technical text-[10px]"
            >
              {p.label}
            </text>
          ))}
    </svg>
  );
}

/**
 * 2. Animated Income vs Expense Grouped Bar Chart (staggered scaleY rise)
 */
export function AnimatedIncomeExpenseChart({
  data = SHOWCASE_INCOME_EXPENSE,
}) {
  const maxVal = 42;
  return (
    <div className="flex h-44 items-end justify-between gap-2.5 px-1 pt-4">
      {data.map((d, idx) => (
        <div key={d.period} className="flex h-full flex-1 flex-col items-center gap-2">
          <div className="flex w-full flex-1 items-end justify-center gap-1">
            <motion.div
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={VIEWPORT_ONCE}
              transition={{ duration: 0.52, delay: idx * 0.06, ease: FINP_EASE }}
              style={{
                height: `${(d.income / maxVal) * 100}%`,
                transformOrigin: "bottom",
              }}
              className="w-2.5 rounded-t-[4px] bg-income sm:w-3"
              title={`Thu: ${d.income} Tr`}
            />
            <motion.div
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={VIEWPORT_ONCE}
              transition={{ duration: 0.52, delay: idx * 0.06 + 0.08, ease: FINP_EASE }}
              style={{
                height: `${(d.expense / maxVal) * 100}%`,
                transformOrigin: "bottom",
              }}
              className="w-2.5 rounded-t-[4px] bg-expense/85 sm:w-3"
              title={`Chi: ${d.expense} Tr`}
            />
          </div>
          <span className="font-technical text-[10.5px] text-ink-muted">{d.period}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * 3. Animated Spending Donut (progressive arc reveal + center summary)
 */
export function AnimatedSpendingDonut({
  data = SHOWCASE_SPENDING_DONUT,
  isEn = false,
}) {
  const size = 148;
  const stroke = 18;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;

  const segments = useMemo(() => {
    return data.reduce((acc, item) => {
      const prev = acc[acc.length - 1];
      const offset = prev ? prev.offset + prev.dashLen : 0;
      const dashLen = (item.pct / 100) * circumference;
      acc.push({ ...item, dashLen, offset });
      return acc;
    }, []);
  }, [data, circumference]);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90 size-full">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--color-surface-3)"
            strokeWidth={stroke}
          />
          {segments.map((seg, idx) => (
            <motion.circle
              key={seg.id}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={stroke}
              strokeDasharray={`${seg.dashLen} ${circumference}`}
              strokeDashoffset={-seg.offset}
              initial={{ opacity: 0, pathLength: 0 }}
              whileInView={{ opacity: 1, pathLength: 1 }}
              viewport={VIEWPORT_ONCE}
              transition={{ duration: 0.65, delay: idx * 0.09, ease: FINP_EASE }}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-medium text-ink-muted">
            {isEn ? "Total spent" : "Tổng chi"}
          </span>
          <span className="text-financial-value text-[15px] text-ink-primary">
            16,45 Tr
          </span>
        </div>
      </div>

      <ul className="w-full space-y-2 text-xs">
        {data.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-ink-secondary">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <span className="truncate">{isEn ? item.labelEn : item.labelVi}</span>
            </span>
            <span className="shrink-0 font-technical text-[11px] font-medium text-ink-primary tabular-nums">
              {item.amount} · {item.pct}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * 4. Animated Mini Cash Flow Sankey (flowing left-to-right SVG ribbons)
 */
export function AnimatedMiniSankey({ isEn = false }) {
  const width = 520;
  const height = 220;

  const incTotal = 36;
  const leftNodes = SHOWCASE_SANKEY_SUMMARY.income;
  const rightNodes = SHOWCASE_SANKEY_SUMMARY.allocation;

  const leftX = 12;
  const midX = 248;
  const rightX = 496;
  const nodeW = 10;
  const padY = 20;
  const usableH = height - padY * 2;

  const buildCol = (items, gap) => {
    const avail = usableH - gap * (items.length - 1);
    return items.reduce((acc, item) => {
      const prev = acc[acc.length - 1];
      const y = prev ? prev.y + prev.h + gap : padY;
      const h = Math.max(12, (item.value / incTotal) * avail);
      acc.push({ ...item, y, h });
      return acc;
    }, []);
  };

  const lPos = buildCol(leftNodes, 18);
  const rPos = buildCol(rightNodes, 12);
  const midTop = padY + 6;
  const midH = usableH - 12;

  const leftPaths = lPos.reduce((acc, n) => {
    const prev = acc[acc.length - 1];
    const cursor = prev ? prev.endCursor : midTop;
    const tH = (n.value / incTotal) * midH;
    const x0 = leftX + nodeW;
    const x1 = midX;
    const mx = (x0 + x1) / 2;
    const d = `M ${x0} ${n.y} C ${mx} ${n.y}, ${mx} ${cursor}, ${x1} ${cursor} L ${x1} ${cursor + tH} C ${mx} ${cursor + tH}, ${mx} ${n.y + n.h}, ${x0} ${n.y + n.h} Z`;
    acc.push({ id: n.id, d, color: n.color, endCursor: cursor + tH });
    return acc;
  }, []);

  const rightPaths = rPos.reduce((acc, n) => {
    const prev = acc[acc.length - 1];
    const cursor = prev ? prev.endCursor : midTop;
    const sH = (n.value / incTotal) * midH;
    const x0 = midX + nodeW;
    const x1 = rightX;
    const mx = (x0 + x1) / 2;
    const d = `M ${x0} ${cursor} C ${mx} ${cursor}, ${mx} ${n.y}, ${x1} ${n.y} L ${x1} ${n.y + n.h} C ${mx} ${n.y + n.h}, ${mx} ${cursor + sH}, ${x0} ${cursor + sH} Z`;
    acc.push({ id: n.id, d, color: n.color, endCursor: cursor + sH });
    return acc;
  }, []);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label="Sơ đồ dòng tiền Sankey minh họa"
    >
      {/* Left flow ribbons */}
      {leftPaths.map((p, idx) => (
        <motion.path
          key={p.id}
          d={p.d}
          fill={p.color}
          initial={{ opacity: 0, scaleX: 0 }}
          whileInView={{ opacity: 0.28, scaleX: 1 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.65, delay: idx * 0.1, ease: FINP_EASE }}
          style={{ transformOrigin: `${leftX + nodeW}px center` }}
        />
      ))}

      {/* Right flow ribbons */}
      {rightPaths.map((p, idx) => (
        <motion.path
          key={p.id}
          d={p.d}
          fill={p.color}
          initial={{ opacity: 0, scaleX: 0 }}
          whileInView={{ opacity: 0.3, scaleX: 1 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.65, delay: 0.28 + idx * 0.08, ease: FINP_EASE }}
          style={{ transformOrigin: `${midX + nodeW}px center` }}
        />
      ))}

      {/* Left Nodes */}
      {lPos.map((n) => (
        <g key={n.id}>
          <rect x={leftX} y={n.y} width={nodeW} height={n.h} rx={3} fill={n.color} />
          <text
            x={leftX + nodeW + 8}
            y={n.y + n.h / 2 - 2}
            fill="var(--color-ink-primary)"
            className="font-ui text-[11px] font-semibold"
          >
            {isEn ? n.labelEn : n.labelVi}
          </text>
          <text
            x={leftX + nodeW + 8}
            y={n.y + n.h / 2 + 11}
            fill="var(--color-ink-muted)"
            className="font-technical text-[10px]"
          >
            {n.value} Tr · {n.pct}
          </text>
        </g>
      ))}

      {/* Center Node */}
      <rect x={midX} y={midTop} width={nodeW} height={midH} rx={3} fill="var(--color-brand)" />
      <text
        x={midX + nodeW / 2}
        y={midTop - 7}
        textAnchor="middle"
        fill="var(--color-ink-primary)"
        className="font-ui text-[10.5px] font-semibold"
      >
        {isEn ? "Total Income · 36M" : "Tổng thu · 36 Tr"}
      </text>

      {/* Right Nodes */}
      {rPos.map((n) => (
        <g key={n.id}>
          <rect x={rightX} y={n.y} width={nodeW} height={n.h} rx={3} fill={n.color} />
          <text
            x={rightX - 8}
            y={n.y + n.h / 2 - 2}
            textAnchor="end"
            fill="var(--color-ink-primary)"
            className="font-ui text-[11px] font-semibold"
          >
            {isEn ? n.labelEn : n.labelVi}
          </text>
          <text
            x={rightX - 8}
            y={n.y + n.h / 2 + 10}
            textAnchor="end"
            fill="var(--color-ink-muted)"
            className="font-technical text-[10px]"
          >
            {n.value} Tr · {n.pct}
          </text>
        </g>
      ))}
    </svg>
  );
}
