import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney, formatPercent } from "@/shared/lib/formatMoney";

const RANK_PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
];

/**
 * Reusable Ranked Horizontal Bar Chart for Categories & Top Merchants.
 * Displays rank, label, transaction count, amount, % share, and clickable drill-down.
 */
export default function HorizontalRankBarChart({
  items = [],
  currency = "VND",
  selectedId = null,
  onSelectItem = null,
  tone = null, // optional override color var e.g. "var(--color-income)"
}) {
  const { lang } = useI18n();
  const maxPct = items.reduce((mx, item) => Math.max(mx, Number(item.percent) || 0), 0);

  return (
    <ul className="space-y-2.5">
      {items.map((item, idx) => {
        const pct = Math.max(0, Number(item.percent) || 0);
        const relWidth = maxPct > 0 ? Math.max(3, (pct / maxPct) * 100) : 0;
        const barColor = item.color ?? tone ?? RANK_PALETTE[idx % RANK_PALETTE.length];
        const isSelected = selectedId !== null && selectedId === item.id;
        const dimmed = selectedId !== null && !isSelected;

        return (
          <li key={item.id}>
            <button
              type="button"
              disabled={!onSelectItem}
              onClick={onSelectItem ? () => onSelectItem(item) : undefined}
              className={[
                "w-full rounded-[10px] border px-3 py-2.5 text-left transition-colors duration-150",
                onSelectItem ? "cursor-pointer" : "cursor-default",
                isSelected
                  ? "border-brand-border bg-brand-soft/75"
                  : "border-transparent hover:border-border-soft hover:bg-surface-2",
                dimmed ? "opacity-55" : "",
              ].join(" ")}
            >
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: barColor }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-ink-primary">
                    {item.label}
                  </span>
                  {item.count != null && (
                    <span className="shrink-0 text-[11px] text-ink-muted tabular-nums">
                      ({item.count})
                    </span>
                  )}
                </div>

                <div className="shrink-0 text-right tabular-nums">
                  <span className="font-semibold text-ink-primary">
                    {formatMoney(item.amountDecimal, currency, lang)}
                  </span>
                  <span className="ml-2 text-xs text-ink-muted">
                    {formatPercent(pct, 1, lang)}
                  </span>
                </div>
              </div>

              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-3">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{ width: `${relWidth}%`, backgroundColor: barColor }}
                />
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
