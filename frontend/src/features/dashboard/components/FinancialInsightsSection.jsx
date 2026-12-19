import { memo, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Info,
  PieChart,
  RotateCcw,
  Target,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { translateCategoryName } from "@/shared/lib/categoryLabels";
import { formatMonthLabel } from "@/shared/lib/formatDate";
import { formatMoney, formatPercent } from "@/shared/lib/formatMoney";

/**
 * Pure view-model builder for explainable Financial Insights.
 * Strictly derived from real loaded overview data — zero fabricated scores or advice.
 */
function buildFinancialInsights(overview, currency, lang) {
  if (!overview) return [];
  const isEn = lang === "en";
  const list = [];

  const period = overview.period ?? {};
  const monthLabel = formatMonthLabel(period.month, lang) || (isEn ? "This month" : "Tháng này");
  const cashflow = overview.cashflow_summary ?? {};
  const comparison = cashflow.comparison ?? {};
  const expenseItems = overview.expense_breakdown?.items ?? [];
  const budgetProgress = overview.current_budget?.progress ?? null;
  const goals = overview.goals_summary?.items ?? [];
  const accountsSummary = overview.accounts_summary ?? {};

  // 1. Budget threshold / exceeded insight (highest urgency)
  const riskCats = (budgetProgress?.categories ?? []).filter(
    (c) => c.is_exceeded || c.is_warning || Number(c.percent_used) >= 80
  );
  if (riskCats.length > 0) {
    const topRisk = riskCats.toSorted(
      (a, b) => Number(b.percent_used ?? 0) - Number(a.percent_used ?? 0)
    )[0];
    const pct = Number(topRisk.percent_used ?? 0);
    const exceeded = Boolean(topRisk.is_exceeded || pct >= 100);
    list.push({
      id: `budget-risk-${topRisk.category_id}`,
      tone: exceeded ? "danger" : "warning",
      Icon: AlertTriangle,
      periodLabel: budgetProgress.name || monthLabel,
      title: exceeded
        ? isEn
          ? `${topRisk.category_name} exceeded its budget`
          : `Danh mục ${topRisk.category_name} đã vượt hạn mức`
        : isEn
          ? `${topRisk.category_name} reached ${formatPercent(pct, 0, lang)} of limit`
          : `Danh mục ${topRisk.category_name} đã dùng ${formatPercent(pct, 0, lang)} hạn mức`,
      metric: `${formatMoney(topRisk.spent_amount, "VND", lang)} / ${formatMoney(topRisk.limit_amount, "VND", lang)}`,
      reason: isEn
        ? "Triggered by your active budget category threshold."
        : "Hiển thị vì danh mục đã chạm ngưỡng cảnh báo trong kỳ ngân sách đang áp dụng.",
      ctaLabel: isEn ? "Review budget" : "Xem ngân sách",
      ctaTo: "/budgets",
    });
  }

  // 2. Spending change vs prior month
  const expChange = comparison.expense_change_percent;
  if (expChange !== null && expChange !== undefined && Number.isFinite(Number(expChange))) {
    const val = Number(expChange);
    if (Math.abs(val) >= 5) {
      const higher = val > 0;
      list.push({
        id: "spending-mom",
        tone: higher ? "warning" : "income",
        Icon: higher ? TrendingUp : TrendingDown,
        periodLabel: isEn ? "Month-to-date vs. last month" : "Cùng kỳ tháng trước",
        title: higher
          ? isEn
            ? `Spending is up ${formatPercent(Math.abs(val), 1, lang)}`
            : `Chi tiêu tăng ${formatPercent(Math.abs(val), 1, lang)} so với kỳ trước`
          : isEn
            ? `Spending is down ${formatPercent(Math.abs(val), 1, lang)}`
            : `Chi tiêu giảm ${formatPercent(Math.abs(val), 1, lang)} so với kỳ trước`,
        metric: formatMoney(cashflow.expense_base, currency, lang),
        reason: isEn
          ? "Compares cumulative expenses from day 1 to today against the same window last month."
          : "So sánh tổng chi lũy kế từ đầu tháng tới hôm nay với cùng số ngày tháng trước.",
        ctaLabel: isEn ? "Analyze spending" : "Phân tích chi tiêu",
        ctaTo: "/reports?tab=spending",
      });
    }
  }

  // 3. Top spending category
  if (expenseItems.length > 0) {
    const top = expenseItems[0];
    const share = Number(top.percent ?? 0);
    const rawLabel =
      top.key === "__other__"
        ? isEn
          ? "Other categories"
          : "Danh mục khác"
        : top.key === "__uncategorized__"
          ? isEn
            ? "Uncategorized"
            : "Chưa phân loại"
          : translateCategoryName(top.label || top.name, top.code, lang);
    if (rawLabel && Number(top.amount_base ?? 0) > 0) {
      list.push({
        id: "top-spending-cat",
        tone: "info",
        Icon: PieChart,
        periodLabel: monthLabel,
        title: isEn
          ? `${rawLabel} is your largest expense`
          : `${rawLabel} là nhóm chi tiêu lớn nhất`,
        metric: `${formatMoney(top.amount_base, currency, lang)} (${formatPercent(share, 1, lang)})`,
        reason: isEn
          ? "Ranked #1 by total expense amount in the selected period."
          : "Đứng đầu theo tỷ trọng chi tiêu trong kỳ đang xem.",
        ctaLabel: isEn ? "Inspect in Reports" : "Xem trong Báo cáo",
        ctaTo: "/reports?tab=spending",
      });
    }
  }

  // 4. Positive / Deficit Cashflow
  const netNum = Number(cashflow.net_base ?? 0);
  const incNum = Number(cashflow.income_base ?? 0);
  if (incNum > 0 && netNum !== 0) {
    const isSurplus = netNum > 0;
    list.push({
      id: "cashflow-balance",
      tone: isSurplus ? "income" : "danger",
      Icon: isSurplus ? TrendingUp : TrendingDown,
      periodLabel: monthLabel,
      title: isSurplus
        ? isEn
          ? "Positive monthly cash flow"
          : "Dòng tiền tháng đang thặng dư"
        : isEn
          ? "Expenses exceed income this period"
          : "Chi tiêu đang vượt thu nhập",
      metric: `${isSurplus ? "+" : ""}${formatMoney(cashflow.net_base, currency, lang)}`,
      reason: isEn
        ? "Calculated from actual income minus expenses (internal transfers excluded)."
        : "Tính từ thu nhập thực tế trừ chi tiêu thực tế (không tính chuyển khoản nội bộ).",
      ctaLabel: isEn ? "Open Cash Flow report" : "Xem báo cáo Dòng tiền",
      ctaTo: "/reports?tab=cashflow",
    });
  }

  // 5. Closest active savings goal
  const activeGoals = goals.filter((g) => g.status === "active");
  if (activeGoals.length > 0) {
    const closest = activeGoals.toSorted(
      (a, b) => Number(b.progress_percent ?? 0) - Number(a.progress_percent ?? 0)
    )[0];
    const pct = Number(closest.progress_percent ?? 0);
    list.push({
      id: `goal-momentum-${closest.id}`,
      tone: "brand",
      Icon: Target,
      periodLabel: isEn ? "Savings Goal" : "Mục tiêu tiết kiệm",
      title: isEn
        ? `${closest.name} is ${formatPercent(pct, 0, lang)} funded`
        : `Mục tiêu "${closest.name}" đã đạt ${formatPercent(pct, 0, lang)}`,
      metric:
        closest.monthly_needed != null
          ? `${isEn ? "Need" : "Cần góp"} ${formatMoney(closest.monthly_needed, "VND", lang)}/${isEn ? "mo" : "tháng"}`
          : `${formatMoney(closest.current_amount, "VND", lang)} / ${formatMoney(closest.target_amount, "VND", lang)}`,
      reason: isEn
        ? "Highlighted as your furthest-along active savings goal."
        : "Mục tiêu đang tích lũy có tiến độ hoàn thành cao nhất hiện tại.",
      ctaLabel: isEn ? "View goals" : "Mở Mục tiêu",
      ctaTo: "/goals",
    });
  }

  // 6. Currency FX caveat
  if (
    (accountsSummary.missing_rate_accounts_count ?? 0) > 0 ||
    (cashflow.fx_warnings?.excluded_tx_count ?? 0) > 0
  ) {
    list.push({
      id: "fx-caveat",
      tone: "warning",
      Icon: Info,
      periodLabel: currency,
      title: isEn
        ? "Some foreign-currency amounts are excluded"
        : "Một số khoản ngoại tệ chưa có tỷ giá quy đổi",
      metric: `${accountsSummary.missing_rate_accounts_count ?? 0} ${isEn ? "wallet(s)" : "ví"}`,
      reason: isEn
        ? "FINP never adds different currencies together without a valid exchange rate."
        : "FINP không cộng gộp các ngoại tệ khác nhau khi chưa có tỷ giá VCB hợp lệ.",
      ctaLabel: isEn ? "Sync VCB rates" : "Đồng bộ tỷ giá",
      ctaTo: "/accounts",
    });
  }

  return list.slice(0, 4);
}

const TONE_MAP = {
  danger: { badge: "bg-danger-bg text-danger border-danger-border", metric: "text-danger" },
  warning: { badge: "bg-warning-bg text-warning border-warning-border", metric: "text-warning" },
  income: { badge: "bg-income-bg text-income border-income-border", metric: "text-income" },
  brand: { badge: "bg-brand-soft text-brand-700 border-brand-border", metric: "text-brand-700" },
  info: { badge: "bg-info-soft text-info border-info-border", metric: "text-ink-primary" },
};

const FinancialInsightsSection = memo(function FinancialInsightsSection({
  overview,
  currency = "VND",
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [dismissedIds, setDismissedIds] = useState(() => new Set());

  const allInsights = useMemo(
    () => buildFinancialInsights(overview, currency, lang),
    [overview, currency, lang]
  );

  const visible = allInsights.filter((item) => !dismissedIds.has(item.id));
  if (allInsights.length === 0) return null;

  return (
    <section aria-label={isEn ? "Financial Insights" : "Điểm đáng chú ý"} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-[-0.01em] text-ink-primary">
            {isEn ? "Financial Insights" : "Điểm đáng chú ý"}
          </h2>
          <p className="text-xs text-ink-muted">
            {isEn
              ? "Explainable signals computed directly from your loaded ledger data."
              : "Tín hiệu có giải thích rõ ràng, tổng hợp trực tiếp từ dữ liệu tài chính thực tế."}
          </p>
        </div>

        {dismissedIds.size > 0 && (
          <button
            type="button"
            onClick={() => setDismissedIds(new Set())}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-primary"
          >
            <RotateCcw className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>{isEn ? "Restore hidden" : "Hiện lại tất cả"}</span>
          </button>
        )}
      </div>

      {visible.length > 0 && (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {visible.map((item) => {
            const Icon = item.Icon;
            const tone = TONE_MAP[item.tone] ?? TONE_MAP.info;
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-[14px] border border-border bg-surface-1 p-4 shadow-2xs"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tone.badge}`}
                    >
                      <Icon className="size-3" strokeWidth={2} aria-hidden="true" />
                      <span>{item.periodLabel}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setDismissedIds((prev) => {
                          const next = new Set(prev);
                          next.add(item.id);
                          return next;
                        })
                      }
                      aria-label={isEn ? "Dismiss insight" : "Ẩn gợi ý"}
                      className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-primary"
                    >
                      <X className="size-3.5" strokeWidth={2} />
                    </button>
                  </div>

                  <h3 className="text-[13.5px] font-semibold leading-snug text-ink-primary">
                    {item.title}
                  </h3>

                  <p className={`text-sm font-bold tabular-nums ${tone.metric}`}>
                    {item.metric}
                  </p>

                  <p className="text-[11.5px] leading-relaxed text-ink-muted">
                    {item.reason}
                  </p>
                </div>

                <div className="border-t border-border-soft pt-2.5">
                  <Link
                    to={item.ctaTo}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                  >
                    <span>{item.ctaLabel}</span>
                    <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
});

export default FinancialInsightsSection;
