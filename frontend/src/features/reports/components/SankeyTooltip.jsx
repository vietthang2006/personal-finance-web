import { formatCashFlowMoney, formatSharePercent } from "../lib/cashFlowFormatters";

/**
 * Floating tooltip for Sankey nodes and flow links.
 * Uses fixed positioning clamped to the viewport so it is never clipped inside scroll containers.
 */
export default function SankeyTooltip({ hover, currency = "VND", lang = "vi" }) {
  if (!hover || !hover.item) return null;

  const isEn = lang === "en";
  const { type, item, clientX, clientY } = hover;

  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const tooltipW = 248;
  const tooltipH = 110;

  const left = Math.min(Math.max(12, clientX + 14), vw - tooltipW - 12);
  const top = Math.min(Math.max(12, clientY - 12), vh - tooltipH - 12);

  return (
    <div
      role="status"
      aria-live="polite"
      style={{ left: `${left}px`, top: `${top}px`, width: `${tooltipW}px` }}
      className="pointer-events-none fixed z-50 rounded-[12px] border border-border bg-surface-1/98 p-3 shadow-[var(--shadow-popover)] backdrop-blur-xs"
    >
      {type === "node" ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            <p className="truncate text-xs font-semibold text-ink-primary">
              {item.label}
            </p>
          </div>
          <p className="text-sm font-bold text-ink-primary tabular-nums">
            {formatCashFlowMoney(item.decimal, currency, lang)}
          </p>
          <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted tabular-nums">
            <span>
              {isEn ? "Share" : "Tỷ trọng"}:{" "}
              <strong className="font-semibold text-ink-secondary">
                {formatSharePercent(item.shareOfParent)}
              </strong>
            </span>
            {typeof item.txCount === "number" && (
              <span>
                {item.txCount} {isEn ? "tx" : "giao dịch"}
              </span>
            )}
          </div>
          {item.filterSpec && (
            <p className="border-t border-border-soft pt-1 text-[10px] font-medium text-brand">
              {isEn ? "Click to filter transactions below" : "Nhấn để lọc giao dịch bên dưới"}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-ink-primary">
            {item.sourceLabel} <span className="text-ink-muted">→</span> {item.targetLabel}
          </p>
          <p className="text-sm font-bold text-ink-primary tabular-nums">
            {formatCashFlowMoney(item.decimal, currency, lang)}
          </p>
          <p className="text-[11px] text-ink-muted tabular-nums">
            {isEn ? "Flow share" : "Tỷ trọng luồng"}:{" "}
            <strong className="font-semibold text-ink-secondary">
              {formatSharePercent(item.shareOfSource)}
            </strong>
          </p>
        </div>
      )}
    </div>
  );
}
