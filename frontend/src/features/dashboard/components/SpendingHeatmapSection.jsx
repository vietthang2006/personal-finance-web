import { memo, useMemo } from "react";
import { Card } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";

/**
 * GitHub-style daily spending intensity heatmap for the active month.
 */
const SpendingHeatmapSection = memo(function SpendingHeatmapSection({
  dailyCashflow,
  currency = "VND",
  isLoading = false,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const { cells, maxExpense } = useMemo(() => {
    const raw = dailyCashflow?.items ?? dailyCashflow?.series ?? dailyCashflow ?? [];
    if (!Array.isArray(raw) || raw.length === 0) {
      return { cells: [], maxExpense: 0 };
    }
    const mapped = raw.map((d) => ({
      date: d.date,
      expense: Math.max(0, Number(d.expense_base ?? d.expense ?? 0)),
      income: Math.max(0, Number(d.income_base ?? d.income ?? 0)),
    }));
    const maxExp = Math.max(...mapped.map((m) => m.expense), 0);
    return { cells: mapped, maxExpense: maxExp };
  }, [dailyCashflow]);

  if (isLoading || cells.length === 0) return null;

  function levelClass(expense) {
    if (expense <= 0 || maxExpense <= 0) return "bg-surface-2 border-border-soft";
    const ratio = expense / maxExpense;
    if (ratio < 0.25) return "bg-expense/20 border-expense/30";
    if (ratio < 0.5) return "bg-expense/45 border-expense/50";
    if (ratio < 0.75) return "bg-expense/70 border-expense/75";
    return "bg-expense border-expense";
  }

  return (
    <Card padding="md" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink-primary">
            {isEn ? "Daily Spending Intensity" : "Bản đồ nhiệt chi tiêu theo ngày"}
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {isEn
              ? "Hover any day to inspect exact daily outflow across the month."
              : "Di chuột vào từng ngày để xem mức chi tiêu thực tế trong tháng."}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
          <span>{isEn ? "Less" : "Ít"}</span>
          <span className="size-3 rounded-[4px] border border-border-soft bg-surface-2" />
          <span className="size-3 rounded-[4px] border border-expense/30 bg-expense/20" />
          <span className="size-3 rounded-[4px] border border-expense/50 bg-expense/45" />
          <span className="size-3 rounded-[4px] border border-expense/75 bg-expense/70" />
          <span className="size-3 rounded-[4px] border border-expense bg-expense" />
          <span>{isEn ? "More" : "Nhiều"}</span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-11 md:grid-cols-16">
        {cells.map((cell) => {
          const dayNum = cell.date ? Number(String(cell.date).slice(-2)) : "";
          return (
            <div
              key={cell.date}
              title={`${formatDate(cell.date, lang)} — ${isEn ? "Expense" : "Chi"}: ${formatMoney(cell.expense, currency)}`}
              className={[
                "flex aspect-square items-center justify-center rounded-[8px] border font-mono text-[11px] font-medium transition-transform hover:scale-105",
                cell.expense > 0 && maxExpense > 0 && cell.expense / maxExpense >= 0.5
                  ? "text-white"
                  : "text-ink-muted",
                levelClass(cell.expense),
              ].join(" ")}
            >
              {dayNum}
            </div>
          );
        })}
      </div>
    </Card>
  );
});

export default SpendingHeatmapSection;
