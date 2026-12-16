import { memo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Info,
  RotateCcw,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Badge, Button, Card } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";

function KpiCardSkeleton({ tint = "default" }) {
  return (
    <Card tint={tint} padding="md" className="min-h-[168px]">
      <div className="flex h-full flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="h-3.5 w-28 rounded-full bg-shell/70 skeleton-shimmer" />
          <div className="size-10 rounded-full bg-shell/70 skeleton-shimmer" />
        </div>
        <div className="h-8 w-40 rounded-xl bg-shell/70 skeleton-shimmer" />
        <div className="h-3.5 w-36 rounded-full bg-shell/70 skeleton-shimmer" />
      </div>
    </Card>
  );
}

function KpiErrorCard({ tint, title, message, onRetry, isEn }) {
  return (
    <Card tint={tint} padding="md" className="min-h-[168px]">
      <div className="flex h-full flex-col justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-ink-secondary">{title}</p>
          <p className="mt-2 text-xs font-medium text-danger">{message}</p>
        </div>
        <div>
          <Button
            variant="secondary"
            size="sm"
            className="bg-shell text-ink-primary shadow-2xs hover:bg-surface"
            onClick={onRetry}
          >
            <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{isEn ? "Retry" : "Thử lại"}</span>
          </Button>
        </div>
      </div>
    </Card>
  );
}

function NetStatusBadge({ netStatus, isEn }) {
  if (netStatus === "surplus") {
    return (
      <Badge variant="income" className="bg-shell/85">
        {isEn ? "+ Surplus" : "+ Thặng dư"}
      </Badge>
    );
  }
  if (netStatus === "deficit") {
    return (
      <Badge variant="expense" className="bg-shell/85">
        {isEn ? "− Deficit" : "− Chi vượt thu"}
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" className="bg-shell/85">
      {isEn ? "Balanced" : "Cân bằng"}
    </Badge>
  );
}

function ChangeBadge({ percent, invertColor = false, isEn }) {
  if (percent === null || percent === undefined || !Number.isFinite(Number(percent))) {
    return null;
  }
  const value = Number(percent);
  const rounded = Math.abs(value).toFixed(1);
  const isPositive = value > 0;
  const isNegative = value < 0;

  let variant = "neutral";
  if (isPositive) {
    variant = invertColor ? "expense" : "income";
  } else if (isNegative) {
    variant = invertColor ? "income" : "expense";
  }

  const sign = isPositive ? "+" : isNegative ? "−" : "";
  return (
    <Badge
      variant={variant}
      size="sm"
      className="bg-shell/85 tabular-nums"
      title={isEn ? "Compared to same period last month" : "So với cùng kỳ tháng trước"}
    >
      {sign}
      {rounded}% {isEn ? "MoM" : "so tháng trước"}
    </Badge>
  );
}

function formatPeriodRange(period) {
  if (!period?.start_date || !period?.end_date) return "";
  return `${formatDate(period.start_date)} – ${formatDate(period.end_date)}`;
}

function formatMonthLabel(period, isEn) {
  const m = /^(\d{4})-(\d{2})$/.exec(period?.month || "");
  if (!m) return "";
  if (isEn) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
    return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  }
  return `Tháng ${m[2]}/${m[1]}`;
}

const FinancialSummarySection = memo(function FinancialSummarySection({
  currency = "VND",
  period,
  accountsSummary,
  cashflowSummary,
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
  const netWorthNegative = Number(netWorthBase) < 0;

  const incomeBase = cashflowSummary?.income_base ?? "0.00";
  const expenseBase = cashflowSummary?.expense_base ?? "0.00";
  const netBase = cashflowSummary?.net_base ?? "0.00";
  const netStatus = cashflowSummary?.net_status ?? "balanced";
  const savingsRatePercent = cashflowSummary?.savings_rate_percent ?? null;
  const comparison = cashflowSummary?.comparison ?? null;
  const pacing = cashflowSummary?.pacing ?? null;
  const fxWarnings = cashflowSummary?.fx_warnings ?? null;

  const absNetBase = String(netBase).replace(/^-/, "");
  const rangeLabel = formatPeriodRange(period);
  const monthLabel = formatMonthLabel(period, isEn);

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

  return (
    <section
      aria-label={isEn ? "Financial summary" : "Tóm tắt tài chính"}
      className="space-y-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Tổng số dư ròng */}
        {isLoading ? (
          <KpiCardSkeleton tint="lavender" />
        ) : isError ? (
          <KpiErrorCard
            tint="lavender"
            isEn={isEn}
            title={isEn ? "Net balance" : "Tổng số dư ròng"}
            message={
              isEn
                ? "Could not load account balances."
                : "Không tải được số dư tài khoản."
            }
            onRetry={onRetry}
          />
        ) : (
          <Card tint="lavender" decorative padding="md" className="min-h-[168px]">
            <div className="flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="text-[13px] font-medium text-ink-secondary">
                      {isEn ? "Net balance" : "Tổng số dư ròng"}
                    </p>
                    <span className="rounded-full bg-shell/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">
                      {currency}
                    </span>
                  </div>
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-shell/85 text-brand-700 shadow-2xs"
                    aria-hidden="true"
                  >
                    <Wallet className="size-[18px]" strokeWidth={1.75} />
                  </span>
                </div>

                <p
                  className={[
                    "mt-3 text-[22px] font-semibold leading-tight tracking-[-0.02em] tabular-nums 2xl:text-[26px]",
                    netWorthNegative ? "text-expense" : "text-ink-primary",
                  ].join(" ")}
                >
                  {activeAccountCount === 0
                    ? formatMoney("0.00", currency)
                    : formatMoney(netWorthBase, currency)}
                </p>
              </div>

              <div className="text-xs leading-relaxed text-ink-secondary">
                {activeAccountCount === 0 ? (
                  <span>
                    {isEn ? "No active wallets yet. " : "Chưa có ví hoạt động. "}
                    <Link
                      to="/accounts"
                      className="font-semibold text-brand-700 underline-offset-2 hover:underline"
                    >
                      {isEn ? "Create first wallet" : "Tạo ví đầu tiên"}
                    </Link>
                  </span>
                ) : hasLiabilities ? (
                  <p className="tabular-nums">
                    {isEn ? "Assets:" : "Tài sản:"}{" "}
                    {formatMoney(totalAssetsBase, currency)}
                    {" · "}
                    {isEn ? "Debt:" : "Dư nợ:"}{" "}
                    <span className="font-semibold text-expense">
                      −{formatMoney(totalLiabilitiesBase, currency)}
                    </span>
                  </p>
                ) : (
                  <p className="tabular-nums">
                    {isEn
                      ? `Across ${activeAccountCount} active wallet(s)`
                      : `Tính trên ${activeAccountCount} ví đang hoạt động`}
                  </p>
                )}
              </div>
            </div>
          </Card>
        )}

        {/* KPI 2: Thu nhập trong tháng */}
        {isLoading ? (
          <KpiCardSkeleton tint="mint" />
        ) : isError ? (
          <KpiErrorCard
            tint="mint"
            isEn={isEn}
            title={isEn ? "Monthly income" : "Thu nhập trong tháng"}
            message={
              isEn
                ? "Could not load this month's transactions."
                : "Không tải được giao dịch tháng này."
            }
            onRetry={onRetry}
          />
        ) : (
          <Card tint="mint" decorative padding="md" className="min-h-[168px]">
            <div className="flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-medium text-ink-secondary">
                    {isEn ? "Monthly income" : "Thu nhập trong tháng"}
                  </p>
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-shell/85 text-income shadow-2xs"
                    aria-hidden="true"
                  >
                    <ArrowDownLeft className="size-[18px]" strokeWidth={1.85} />
                  </span>
                </div>

                <p className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-income tabular-nums 2xl:text-[26px]">
                  {formatMoney(incomeBase, currency)}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs text-ink-secondary tabular-nums">
                  {rangeLabel ? `${isEn ? "Period" : "Kỳ"} ${rangeLabel}` : monthLabel}
                </span>
                <ChangeBadge
                  percent={comparison?.income_change_percent}
                  invertColor={false}
                  isEn={isEn}
                />
              </div>
            </div>
          </Card>
        )}

        {/* KPI 3: Chi tiêu trong tháng */}
        {isLoading ? (
          <KpiCardSkeleton tint="peach" />
        ) : isError ? (
          <KpiErrorCard
            tint="peach"
            isEn={isEn}
            title={isEn ? "Monthly expense" : "Chi tiêu trong tháng"}
            message={
              isEn
                ? "Could not load this month's expenses."
                : "Không tải được chi tiêu tháng này."
            }
            onRetry={onRetry}
          />
        ) : (
          <Card tint="peach" decorative padding="md" className="min-h-[168px]">
            <div className="flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-medium text-ink-secondary">
                    {isEn ? "Monthly expense" : "Chi tiêu trong tháng"}
                  </p>
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-shell/85 text-expense shadow-2xs"
                    aria-hidden="true"
                  >
                    <ArrowUpRight className="size-[18px]" strokeWidth={1.85} />
                  </span>
                </div>

                <p className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-expense tabular-nums 2xl:text-[26px]">
                  {formatMoney(expenseBase, currency)}
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs text-ink-secondary tabular-nums">
                    {rangeLabel ? `${isEn ? "Period" : "Kỳ"} ${rangeLabel}` : monthLabel}
                  </span>
                  <ChangeBadge
                    percent={comparison?.expense_change_percent}
                    invertColor={true}
                    isEn={isEn}
                  />
                </div>

                {pacing?.daily_safe_to_spend_base != null &&
                Number(pacing.daily_safe_to_spend_base) > 0 ? (
                  <p className="text-[11px] font-medium text-ink-secondary tabular-nums">
                    {isEn ? "Safe daily spend:" : "Hạn mức tiêu an toàn/ngày:"}{" "}
                    <span className="font-semibold text-ink-primary">
                      {formatMoney(pacing.daily_safe_to_spend_base, currency)}
                    </span>
                  </p>
                ) : null}
              </div>
            </div>
          </Card>
        )}

        {/* KPI 4: Chênh lệch thu – chi */}
        {isLoading ? (
          <KpiCardSkeleton tint="violet" />
        ) : isError ? (
          <KpiErrorCard
            tint="violet"
            isEn={isEn}
            title={isEn ? "Net cashflow" : "Chênh lệch thu – chi"}
            message={
              isEn
                ? "Could not calculate this month's net cashflow."
                : "Chưa thể tính chênh lệch tháng này."
            }
            onRetry={onRetry}
          />
        ) : (
          <Card tint="violet" decorative padding="md" className="min-h-[168px]">
            <div className="flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-medium text-ink-secondary">
                    {isEn ? "Net cashflow" : "Chênh lệch thu – chi"}
                  </p>
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-shell/85 text-brand-700 shadow-2xs"
                    aria-hidden="true"
                  >
                    <TrendingUp className="size-[18px]" strokeWidth={1.75} />
                  </span>
                </div>

                <p
                  className={[
                    "mt-3 text-[22px] font-semibold leading-tight tracking-[-0.02em] tabular-nums 2xl:text-[26px]",
                    netStatus === "surplus"
                      ? "text-income"
                      : netStatus === "deficit"
                        ? "text-expense"
                        : "text-ink-primary",
                  ].join(" ")}
                >
                  {netStatus === "surplus" ? "+" : netStatus === "deficit" ? "−" : ""}
                  {formatMoney(absNetBase, currency)}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs text-ink-secondary tabular-nums">
                  {savingsRatePercent != null
                    ? `${isEn ? "Savings rate" : "Tỷ lệ tiết kiệm"}: ${Number(savingsRatePercent).toFixed(1)}%`
                    : monthLabel}
                </span>
                <NetStatusBadge netStatus={netStatus} isEn={isEn} />
              </div>
            </div>
          </Card>
        )}
      </div>

      {fxNotes.length > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warning-bg px-4 py-3 text-[13px] text-warning"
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
            className="shrink-0 rounded-full bg-shell px-3.5 py-1.5 text-xs font-semibold text-ink-primary shadow-2xs transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            {isEn ? "Check FX rates" : "Tra cứu tỷ giá"}
          </Link>
        </div>
      ) : null}
    </section>
  );
});

export default FinancialSummarySection;
