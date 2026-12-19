import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import { Info, RotateCcw, ShieldCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Money,
  RadialGauge,
  SkeletonKpiCard,
  Sparkline,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMonthLabel } from "@/shared/lib/formatDate";
import { formatMoney, formatPercent } from "@/shared/lib/formatMoney";
import { formatPlural } from "@/shared/lib/formatPlural";

function ChangeBadge({ percent, invertColor = false, isEn, lang }) {
  if (percent === null || percent === undefined || !Number.isFinite(Number(percent))) {
    return (
      <span
        className="font-mono text-xs text-ink-muted"
        title={isEn ? "No prior-period baseline" : "Chưa có dữ liệu kỳ trước để so sánh"}
      >
        —
      </span>
    );
  }
  const value = Number(percent);
  const formatted = formatPercent(Math.abs(value), 1, lang);
  const isPositive = value > 0;
  const isNegative = value < 0;

  let variant = "neutral";
  if (isPositive) variant = invertColor ? "expense" : "income";
  else if (isNegative) variant = invertColor ? "income" : "expense";

  const sign = isPositive ? "+" : isNegative ? "−" : "";
  return (
    <Badge
      variant={variant}
      size="sm"
      className="tabular-nums"
      title={
        isEn
          ? "Month-to-date compared to the exact same day window last month"
          : "So sánh lũy kế từ đầu tháng tới hôm nay với cùng số ngày tháng trước"
      }
    >
      {sign}
      {formatted}
    </Badge>
  );
}

const FinancialSummarySection = memo(function FinancialSummarySection({
  currency = "VND",
  period,
  accountsSummary,
  cashflowSummary,
  dailyCashflow,
  currentBudgetProgress,
  isLoading,
  isError,
  onRetry,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const activeAccountCount = accountsSummary?.active_account_count ?? 0;
  const totalAssetsBase = accountsSummary?.total_assets_base ?? "0.00";
  const totalLiabilitiesBase = accountsSummary?.total_liabilities_base ?? "0.00";
  const netWorthBase = accountsSummary?.net_worth_base ?? "0.00";
  const missingRateAccountsCount = accountsSummary?.missing_rate_accounts_count ?? 0;
  const missingAccountCurrencies = accountsSummary?.missing_currencies ?? [];

  const hasLiabilities = Number(totalLiabilitiesBase) > 0;

  const incomeBase = cashflowSummary?.income_base ?? "0.00";
  const expenseBase = cashflowSummary?.expense_base ?? "0.00";
  const netBase = cashflowSummary?.net_base ?? "0.00";
  const netStatus = cashflowSummary?.net_status ?? "balanced";
  const savingsRatePercent = cashflowSummary?.savings_rate_percent ?? null;
  const comparison = cashflowSummary?.comparison ?? null;
  const pacing = cashflowSummary?.pacing ?? null;
  const fxWarnings = cashflowSummary?.fx_warnings ?? null;

  const monthLabel = formatMonthLabel(period?.month, lang);

  const { netSeries, incomeSeries, expenseSeries } = useMemo(() => {
    const raw = dailyCashflow?.items ?? dailyCashflow?.series ?? dailyCashflow ?? [];
    if (!Array.isArray(raw) || raw.length === 0) {
      return { netSeries: [], incomeSeries: [], expenseSeries: [] };
    }
    const inc = [];
    const exp = [];
    const net = [];
    let running = Number(netWorthBase) || 0;
    for (const d of raw) {
      const i = Number(d.income_base ?? d.income ?? 0);
      const e = Number(d.expense_base ?? d.expense ?? 0);
      inc.push(i);
      exp.push(e);
      running += i - e;
      net.push(running);
    }
    return { netSeries: net, incomeSeries: inc, expenseSeries: exp };
  }, [dailyCashflow, netWorthBase]);

  const safeDailyRaw = Number(pacing?.daily_safe_to_spend_base ?? 0);
  const safeDailyCap = currency === "VND" ? 50_000_000 : 100_000;
  const hasValidSafeDaily = safeDailyRaw > 0 && safeDailyRaw < safeDailyCap;
  const budgetPctUsed = currentBudgetProgress
    ? Number(currentBudgetProgress.overall_percent_used ?? 0)
    : null;

  const safeStatus =
    budgetPctUsed === null
      ? "brand"
      : budgetPctUsed >= 100
        ? "danger"
        : budgetPctUsed >= 80
          ? "warning"
          : "brand";

  const safeHealthPct =
    budgetPctUsed === null ? 0 : Math.max(0, Math.min(100, 100 - budgetPctUsed));

  const fxNotes = [];
  if (missingRateAccountsCount > 0) {
    const codes =
      missingAccountCurrencies.length > 0
        ? ` (${missingAccountCurrencies.join(", ")})`
        : "";
    fxNotes.push(
      isEn
        ? `${missingRateAccountsCount} foreign-currency wallet(s)${codes} have no exchange rate to ${currency} yet and are excluded from total balance.`
        : `${missingRateAccountsCount} ví ngoại tệ${codes} chưa có tỷ giá quy đổi sang ${currency} nên chưa cộng vào tổng số dư.`
    );
  }
  if (fxWarnings && fxWarnings.excluded_tx_count > 0) {
    const codes =
      fxWarnings.missing_currencies?.length > 0
        ? ` (${fxWarnings.missing_currencies.join(", ")})`
        : "";
    fxNotes.push(
      isEn
        ? `Excluded ${fxWarnings.excluded_tx_count} foreign-currency transaction(s)${codes} because no exchange rate to ${currency} is available yet.`
        : `Chưa cộng ${fxWarnings.excluded_tx_count} giao dịch ngoại tệ${codes} vào thu/chi tháng này vì chưa có tỷ giá quy đổi sang ${currency}.`
    );
  }

  if (isLoading) {
    return (
      <section className="space-y-4">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="h-[220px] rounded-[20px] border border-border bg-surface-1 p-6 xl:col-span-8">
            <div className="skeleton-shimmer h-4 w-32 rounded-[8px]" />
            <div className="skeleton-shimmer mt-5 h-12 w-64 rounded-[10px]" />
            <div className="skeleton-shimmer mt-6 h-4 w-48 rounded-[8px]" />
          </div>
          <div className="h-[220px] rounded-[20px] border border-border bg-surface-1 p-6 xl:col-span-4">
            <div className="skeleton-shimmer h-4 w-36 rounded-[8px]" />
            <div className="skeleton-shimmer mx-auto mt-5 size-24 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonKpiCard />
          <SkeletonKpiCard />
          <SkeletonKpiCard />
          <SkeletonKpiCard />
        </div>
      </section>
    );
  }

  if (isError) {
    return (
      <Card padding="md" className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm font-medium text-danger">
          {isEn
            ? "Could not load financial summary."
            : "Không tải được dữ liệu tổng quan tài chính."}
        </p>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCcw className="size-3.5" />
          <span>{isEn ? "Retry" : "Thử lại"}</span>
        </Button>
      </Card>
    );
  }

  return (
    <section
      aria-label={isEn ? "Financial summary" : "Tóm tắt tài chính"}
      className="space-y-4"
    >
      {/* Row 1: Hero Net Worth (8 cols) + Safe Daily Spend (4 cols) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="relative overflow-hidden rounded-[16px] border border-border bg-surface-1 p-6 shadow-card xl:col-span-8 sm:p-7">
          <div className="relative z-10 flex h-full flex-col justify-between gap-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    {isEn ? "Total Net Worth" : "Tổng tài sản ròng"}
                  </span>
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-brand-700">
                    {currency}
                  </span>
                </div>

                <div className="mt-2.5">
                  <Money
                    value={activeAccountCount === 0 ? 0 : netWorthBase}
                    currency={currency}
                    animate
                    className="text-[32px] font-bold tracking-[-0.025em] text-ink-primary sm:text-[40px]"
                    symbolClassName="text-ink-muted font-semibold"
                  />
                </div>
              </div>

              <div className="hidden max-w-[168px] flex-col items-end gap-1 overflow-hidden sm:flex">
                <Sparkline
                  data={netSeries}
                  tone="brand"
                  width={156}
                  height={44}
                  showEmptyLabel
                />
                {netSeries.length >= 7 && (
                  <span className="text-xs text-ink-muted">
                    {isEn ? "Period trend" : "Xu hướng trong kỳ"}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-3 border-t border-border-soft pt-4 text-[13px] text-ink-secondary">
              {activeAccountCount > 0 && (Number(totalAssetsBase) > 0 || hasLiabilities) && (
                <div className="space-y-1.5">
                  <div
                    className="flex h-2 w-full overflow-hidden rounded-full bg-surface-3"
                    aria-hidden="true"
                  >
                    {(() => {
                      const assetsNum = Math.max(0, Number(totalAssetsBase) || 0);
                      const liabNum = Math.max(0, Number(totalLiabilitiesBase) || 0);
                      const totalAbs = assetsNum + liabNum;
                      const assetPct = totalAbs > 0 ? (assetsNum / totalAbs) * 100 : 100;
                      const liabPct = totalAbs > 0 ? (liabNum / totalAbs) * 100 : 0;
                      return (
                        <>
                          {assetPct > 0 && (
                            <div
                              className="h-full bg-income transition-[width] duration-300"
                              style={{ width: `${assetPct}%` }}
                            />
                          )}
                          {liabPct > 0 && (
                            <div
                              className="h-full bg-expense transition-[width] duration-300"
                              style={{ width: `${liabPct}%` }}
                            />
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                {activeAccountCount === 0 ? (
                  <span>
                    {isEn ? "No active wallets yet. " : "Chưa có ví hoạt động. "}
                    <Link
                      to="/accounts"
                      className="font-semibold text-brand underline-offset-2 hover:underline"
                    >
                      {isEn ? "Add first account →" : "Thêm tài khoản đầu tiên →"}
                    </Link>
                  </span>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-income" aria-hidden="true" />
                      <span>{isEn ? "Assets:" : "Tài sản:"}</span>
                      <strong className="font-semibold text-ink-primary">
                        {formatMoney(totalAssetsBase, currency)}
                      </strong>
                    </span>
                    {hasLiabilities && (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-expense" aria-hidden="true" />
                        <span>{isEn ? "Liabilities:" : "Dư nợ thẻ:"}</span>
                        <strong className="font-semibold text-expense">
                          −{formatMoney(totalLiabilitiesBase, currency)}
                        </strong>
                      </span>
                    )}
                    <span className="text-ink-muted">
                      {isEn
                        ? formatPlural(
                            activeAccountCount,
                            { enOne: "active account", enOther: "active accounts", vi: "ví & thẻ hoạt động" },
                            "en"
                          )
                        : `${activeAccountCount} ví & thẻ đang hoạt động`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Safe Daily Spend Card — clean empty state with CTA when no budget is configured */}
        <Card padding="md" className="flex flex-col justify-between gap-4 xl:col-span-4">
          {hasValidSafeDaily ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    {isEn ? "Safe to spend today" : "An toàn chi hôm nay"}
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight text-ink-primary">
                    <Money value={safeDailyRaw} currency={currency} animate />
                  </p>
                </div>
                <RadialGauge
                  value={budgetPctUsed !== null ? safeHealthPct : 0}
                  label={isEn ? "left" : "còn lại"}
                  status={safeStatus}
                  size={84}
                />
              </div>

              <div className="flex items-start gap-2 text-[13px] leading-relaxed text-ink-secondary">
                <ShieldCheck
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <span>
                  {budgetPctUsed >= 100
                    ? isEn
                      ? "Monthly budget exceeded — pause non-essential spending."
                      : "Đã vượt ngân sách tháng — nên tạm dừng chi tiêu không thiết yếu."
                    : budgetPctUsed >= 80
                      ? isEn
                        ? "Approaching budget limit — stay within today's allowance."
                        : "Sắp chạm trần ngân sách — giữ chi tiêu trong hạn mức hôm nay."
                      : isEn
                        ? "Healthy runway for the remaining days of the month."
                        : "Nhịp chi tiêu ổn định cho những ngày còn lại trong tháng."}
                </span>
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  {isEn ? "Safe to spend today" : "An toàn chi hôm nay"}
                </p>
                <p className="mt-2.5 text-[13px] leading-relaxed text-ink-secondary">
                  {isEn
                    ? "No budget for this month yet. Set a limit to see how much you can safely spend today."
                    : "Chưa có ngân sách tháng này. Đặt hạn mức để biết hôm nay chi được bao nhiêu."}
                </p>
              </div>
              <div>
                <Link
                  to="/budgets"
                  className="inline-flex h-9 items-center justify-center rounded-[10px] border border-border bg-surface-2 px-3.5 text-[13px] font-semibold text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover"
                >
                  {isEn ? "Set up budget" : "Thiết lập ngân sách"}
                </Link>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Row 2: 4 Clean KPI Cards (no corner icon boxes — just big number, label, delta) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card padding="md" className="flex flex-col justify-between gap-3">
          <span className="text-[13px] font-medium text-ink-secondary">
            {isEn ? "Monthly income" : "Thu nhập tháng này"}
          </span>
          <div className="flex items-end justify-between gap-2 overflow-hidden">
            <Money
              value={incomeBase}
              currency={currency}
              className="text-2xl font-bold tracking-tight text-income"
            />
            <Sparkline data={incomeSeries} tone="income" width={64} height={24} filled={false} />
          </div>
          <div className="flex items-center justify-between gap-2 text-[13px] text-ink-muted">
            <span>{monthLabel}</span>
            <ChangeBadge percent={comparison?.income_change_percent} isEn={isEn} lang={lang} />
          </div>
        </Card>

        <Card padding="md" className="flex flex-col justify-between gap-3">
          <span className="text-[13px] font-medium text-ink-secondary">
            {isEn ? "Monthly expense" : "Chi tiêu tháng này"}
          </span>
          <div className="flex items-end justify-between gap-2 overflow-hidden">
            <Money
              value={expenseBase}
              currency={currency}
              className="text-2xl font-bold tracking-tight text-expense"
            />
            <Sparkline data={expenseSeries} tone="expense" width={64} height={24} filled={false} />
          </div>
          <div className="flex items-center justify-between gap-2 text-[13px] text-ink-muted">
            <span>{monthLabel}</span>
            <ChangeBadge percent={comparison?.expense_change_percent} invertColor isEn={isEn} lang={lang} />
          </div>
        </Card>

        <Card padding="md" className="flex flex-col justify-between gap-3">
          <span className="text-[13px] font-medium text-ink-secondary">
            {isEn ? "Net cashflow" : "Dòng tiền ròng"}
          </span>
          <Money
            value={netBase}
            currency={currency}
            showSign
            signedColor
            className="text-2xl font-bold tracking-tight"
          />
          <div className="flex items-center justify-between gap-2 text-[13px] text-ink-muted">
            <span>{monthLabel}</span>
            <Badge
              variant={
                netStatus === "surplus"
                  ? "income"
                  : netStatus === "deficit"
                    ? "expense"
                    : "neutral"
              }
            >
              {netStatus === "surplus"
                ? isEn
                  ? "Surplus"
                  : "Thặng dư"
                : netStatus === "deficit"
                  ? isEn
                    ? "Deficit"
                    : "Thâm hụt"
                  : isEn
                    ? "Balanced"
                    : "Cân bằng"}
            </Badge>
          </div>
        </Card>

        <Card padding="md" className="flex flex-col justify-between gap-3">
          <span className="text-[13px] font-medium text-ink-secondary">
            {isEn ? "Savings rate" : "Tỷ lệ tiết kiệm"}
          </span>
          <p className="font-num text-2xl font-bold tracking-tight text-ink-primary tabular-nums">
            {savingsRatePercent != null && Number.isFinite(Number(savingsRatePercent))
              ? formatPercent(Number(savingsRatePercent), 1, lang)
              : "—"}
          </p>
          <div className="flex items-center justify-between gap-2 text-[13px] text-ink-muted">
            <span>{isEn ? "Target ≥ 20%" : "Mục tiêu ≥ 20%"}</span>
            {savingsRatePercent != null && (
              <Badge variant={Number(savingsRatePercent) >= 20 ? "income" : "neutral"}>
                {Number(savingsRatePercent) >= 20
                  ? isEn
                    ? "Healthy"
                    : "Tốt"
                  : isEn
                    ? "Building"
                    : "Đang tích lũy"}
              </Badge>
            )}
          </div>
        </Card>
      </div>

      {fxNotes.length > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-warning-border bg-warning-bg px-4 py-3 text-[13px] text-warning"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              {fxNotes.map((note) => (
                <p key={note} className="leading-snug">
                  {note}
                </p>
              ))}
            </div>
          </div>

          <Link
            to="/accounts"
            className="shrink-0 rounded-[8px] border border-border bg-surface-1 px-3.5 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover"
          >
            {isEn ? "Check FX rates" : "Tra cứu tỷ giá"}
          </Link>
        </div>
      ) : null}
    </section>
  );
});

export default FinancialSummarySection;
