import { memo, useMemo, useState } from "react";
import { Lightbulb, Sparkles, TrendingDown, TrendingUp, X } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { translateCategoryName } from "@/shared/lib/categoryLabels";
import { formatMoney, formatPercent } from "@/shared/lib/formatMoney";

function isCleanInsightText(text) {
  if (!text || typeof text !== "string") return false;
  return !/\(—\)|\bundefined\b|\bnull\b|\bNaN\b|\[object|\$\{/.test(text);
}

const DashboardInsightsStrip = memo(function DashboardInsightsStrip({
  overview,
  currency = "VND",
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [dismissed, setDismissed] = useState(() => new Set());

  const insights = useMemo(() => {
    if (!overview) return [];
    const list = [];
    const cashflow = overview.cashflow_summary ?? {};
    const comparison = cashflow.comparison ?? {};
    const expenseItems = overview.expense_breakdown?.items ?? [];
    const budgetProgress = overview.current_budget?.progress ?? null;
    const period = overview.period ?? {};

    // 1. Top expense category share (only when amount & name are valid)
    if (expenseItems.length > 0) {
      const top = expenseItems[0];
      const topShare = Number(top.percent ?? 0);
      const topAmt = Number(top.amount ?? 0);
      const rawName = top.name || top.category_name;
      if (rawName && Number.isFinite(topShare) && topShare >= 35 && Number.isFinite(topAmt) && topAmt > 0) {
        const catName = translateCategoryName(rawName, top.code, lang);
        const amtText = formatMoney(topAmt, currency, lang);
        const pctText = formatPercent(topShare, 0, lang);
        if (catName && amtText !== "—") {
          list.push({
            id: "top-category",
            tone: "info",
            Icon: Lightbulb,
            text: isEn
              ? `${catName} accounts for ${pctText} of your spending this month (${amtText}).`
              : `${catName} chiếm ${pctText} tổng chi tiêu tháng này (${amtText}).`,
          });
        }
      }
    }

    // 2. Expense MoM delta
    const expChange = comparison.expense_change_percent;
    if (expChange !== null && expChange !== undefined && Number.isFinite(Number(expChange))) {
      const val = Number(expChange);
      if (Math.abs(val) >= 10) {
        const higher = val > 0;
        const pctText = formatPercent(Math.abs(val), 0, lang);
        list.push({
          id: "expense-mom",
          tone: higher ? "warning" : "income",
          Icon: higher ? TrendingUp : TrendingDown,
          text: isEn
            ? `Spending is ${pctText} ${higher ? "higher" : "lower"} than the same window last month.`
            : `Chi tiêu đang ${higher ? "cao hơn" : "thấp hơn"} ${pctText} so với cùng kỳ tháng trước.`,
        });
      }
    }

    // 3. Budget runway
    if (budgetProgress && Number(budgetProgress.overall_percent_used) > 0) {
      const usedPct = Number(budgetProgress.overall_percent_used);
      const remainPct = Math.max(0, 100 - usedPct);
      const remainText = formatPercent(remainPct, 0, lang);
      const endDate = period.end_date ? new Date(period.end_date) : null;
      const daysLeft =
        endDate && !Number.isNaN(endDate.getTime())
          ? Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / 86400000))
          : null;
      list.push({
        id: "budget-runway",
        tone: usedPct >= 90 ? "warning" : "brand",
        Icon: Sparkles,
        text: isEn
          ? `${daysLeft != null ? `${daysLeft} days left · ` : ""}${remainText} of your monthly budget remains.`
          : `${daysLeft != null ? `Còn ${daysLeft} ngày trong kỳ · ` : ""}Ngân sách tháng còn lại ${remainText}.`,
      });
    }

    return list.filter((item) => isCleanInsightText(item.text)).slice(0, 3);
  }, [overview, currency, isEn, lang]);

  const visible = insights.filter((item) => !dismissed.has(item.id));
  if (visible.length === 0) return null;

  const toneCls = {
    brand: "text-brand",
    income: "text-income",
    warning: "text-warning",
    info: "text-info",
  };

  return (
    <section
      aria-label={isEn ? "Smart insights" : "Gợi ý tài chính"}
      className="grid grid-cols-1 gap-3 md:grid-cols-3"
    >
      {visible.map((item) => {
        const Icon = item.Icon;
        return (
          <div
            key={item.id}
            className="flex items-start justify-between gap-3 rounded-[14px] border border-border bg-surface-1 px-4 py-3 shadow-2xs"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <Icon
                className={["mt-0.5 size-4 shrink-0", toneCls[item.tone] ?? toneCls.info].join(" ")}
                strokeWidth={2}
                aria-hidden="true"
              />
              <p className="text-[13px] leading-snug text-ink-secondary">{item.text}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setDismissed((prev) => {
                  const next = new Set(prev);
                  next.add(item.id);
                  return next;
                })
              }
              aria-label={isEn ? "Dismiss insight" : "Ẩn gợi ý"}
              className="shrink-0 cursor-pointer rounded-[6px] p-1 text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-primary"
            >
              <X className="size-3.5" strokeWidth={2} />
            </button>
          </div>
        );
      })}
    </section>
  );
});

export default DashboardInsightsStrip;
