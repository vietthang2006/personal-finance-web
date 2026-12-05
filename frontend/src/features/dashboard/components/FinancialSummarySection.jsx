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
import { formatMoney } from "@/shared/lib/formatMoney";

function KpiCardSkeleton({ tint = "default" }) {
  return (
    <Card tint={tint} padding="md" className="min-h-[156px]">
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
    <Card tint={tint} padding="md" className="min-h-[156px]">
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

function NetStatusBadge({ netSign, isEn }) {
  if (netSign > 0) {
    return (
      <Badge variant="income" className="bg-shell/85">
        {isEn ? "+ Surplus" : "+ Thặng dư"}
      </Badge>
    );
  }
  if (netSign < 0) {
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

const FinancialSummarySection = memo(function FinancialSummarySection({
  currency,
  monthWindow,
  accountsSummary,
  accountsLoading,
  accountsError,
  onRetryAccounts,
  cashflow,
  cashflowLoading,
  cashflowError,
  onRetryCashflow,
  isCashflowTruncated,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const activeAccounts = accountsSummary?.activeAccounts ?? [];
  const missingRateCount = accountsSummary?.missingRateCount ?? 0;
  const hasLiabilities = accountsSummary?.hasLiabilities ?? false;
  const netWorthNegative = accountsSummary?.netWorthNegative ?? false;

  const limitationNotes = [];
  if (missingRateCount > 0) {
    limitationNotes.push(
      isEn
        ? `${missingRateCount} foreign-currency wallet(s) have no exchange rate to ${currency} yet and are excluded from total balance.`
        : `${missingRateCount} ví ngoại tệ chưa có tỷ giá quy đổi sang ${currency} nên chưa cộng vào tổng số dư.`
    );
  }
  if (cashflow && cashflow.foreignCurrencyCount > 0) {
    limitationNotes.push(
      isEn
        ? `Excluded ${cashflow.foreignCurrencyCount} foreign-currency transaction(s) (${cashflow.foreignCurrencies.join(", ")}) because no exchange rate to ${currency} is available yet.`
        : `Chưa cộng ${cashflow.foreignCurrencyCount} giao dịch ngoại tệ (${cashflow.foreignCurrencies.join(", ")}) vào thu/chi tháng này vì chưa có tỷ giá quy đổi sang ${currency}.`
    );
  }
  if (isCashflowTruncated) {
    limitationNotes.push(
      isEn
        ? "Monthly cashflow totals are capped at the 500 most recent transactions due to API pagination."
        : "Số liệu thu/chi tháng chỉ tổng hợp tối đa 500 giao dịch gần nhất do giới hạn phân trang của API hiện tại."
    );
  }

  return (
    <section aria-label={isEn ? "Financial summary" : "Tóm tắt tài chính"} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Tổng số dư ròng */}
        {accountsLoading ? (
          <KpiCardSkeleton tint="lavender" />
        ) : accountsError ? (
          <KpiErrorCard
            tint="lavender"
            title={isEn ? "Net balance" : "Tổng số dư ròng"}
            message={isEn ? "Could not load account balances." : "Không tải được số dư tài khoản."}
            onRetry={onRetryAccounts}
          />
        ) : (
          <Card tint="lavender" decorative padding="md" className="min-h-[156px]">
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
                  {activeAccounts.length === 0
                    ? formatMoney("0.00", currency)
                    : formatMoney(accountsSummary?.netWorthBase, currency)}
                </p>
              </div>

              <div className="text-xs leading-relaxed text-ink-secondary">
                {activeAccounts.length === 0 ? (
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
                    {formatMoney(accountsSummary?.totalAssetsBase, currency)}
                    {" · "}
                    {isEn ? "Debt:" : "Dư nợ:"}{" "}
                    <span className="font-semibold text-expense">
                      −{formatMoney(accountsSummary?.totalLiabilitiesBase, currency)}
                    </span>
                  </p>
                ) : (
                  <p className="tabular-nums">
                    {isEn
                      ? `Across ${activeAccounts.length} active wallet(s)`
                      : `Tính trên ${activeAccounts.length} ví đang hoạt động`}
                  </p>
                )}
              </div>
            </div>
          </Card>
        )}

        {/* KPI 2: Thu nhập trong tháng */}
        {cashflowLoading || accountsLoading ? (
          <KpiCardSkeleton tint="mint" />
        ) : cashflowError ? (
          <KpiErrorCard
            tint="mint"
            isEn={isEn}
            title={isEn ? "Monthly income" : "Thu nhập trong tháng"}
            message={
              isEn
                ? "Could not load this month's transactions."
                : "Không tải được giao dịch tháng này."
            }
            onRetry={onRetryCashflow}
          />
        ) : (
          <Card tint="mint" decorative padding="md" className="min-h-[156px]">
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
                  {formatMoney(cashflow?.incomeDecimal ?? "0.00", currency)}
                </p>
              </div>

              <p className="text-xs text-ink-secondary tabular-nums">
                {isEn ? "Period" : "Kỳ"} {monthWindow.rangeLabel}
              </p>
            </div>
          </Card>
        )}

        {/* KPI 3: Chi tiêu trong tháng */}
        {cashflowLoading || accountsLoading ? (
          <KpiCardSkeleton tint="peach" />
        ) : cashflowError ? (
          <KpiErrorCard
            tint="peach"
            isEn={isEn}
            title={isEn ? "Monthly expense" : "Chi tiêu trong tháng"}
            message={
              isEn
                ? "Could not load this month's expenses."
                : "Không tải được chi tiêu tháng này."
            }
            onRetry={onRetryCashflow}
          />
        ) : (
          <Card tint="peach" decorative padding="md" className="min-h-[156px]">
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
                  {formatMoney(cashflow?.expenseDecimal ?? "0.00", currency)}
                </p>
              </div>

              <p className="text-xs text-ink-secondary tabular-nums">
                {isEn ? "Period" : "Kỳ"} {monthWindow.rangeLabel}
              </p>
            </div>
          </Card>
        )}

        {/* KPI 4: Chênh lệch thu – chi */}
        {cashflowLoading || accountsLoading ? (
          <KpiCardSkeleton tint="violet" />
        ) : cashflowError ? (
          <KpiErrorCard
            tint="violet"
            isEn={isEn}
            title={isEn ? "Net cashflow" : "Chênh lệch thu – chi"}
            message={
              isEn
                ? "Could not calculate this month's net cashflow."
                : "Chưa thể tính chênh lệch tháng này."
            }
            onRetry={onRetryCashflow}
          />
        ) : (
          <Card tint="violet" decorative padding="md" className="min-h-[156px]">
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
                    cashflow?.netSign > 0
                      ? "text-income"
                      : cashflow?.netSign < 0
                        ? "text-expense"
                        : "text-ink-primary",
                  ].join(" ")}
                >
                  {cashflow?.netSign > 0 ? "+" : cashflow?.netSign < 0 ? "−" : ""}
                  {formatMoney(cashflow?.absNetDecimal ?? "0.00", currency)}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-ink-secondary tabular-nums">
                  {monthWindow.monthLabel}
                </span>
                <NetStatusBadge netSign={cashflow?.netSign ?? 0} isEn={isEn} />
              </div>
            </div>
          </Card>
        )}
      </div>

      {limitationNotes.length > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warning-bg px-4 py-3 text-[13px] text-warning"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              {limitationNotes.map((note) => (
                <p key={note} className="leading-snug">
                  {note}
                </p>
              ))}
            </div>
          </div>

          {(missingRateCount > 0 || (cashflow && cashflow.foreignCurrencyCount > 0)) ? (
            <Link
              to="/accounts"
              className="shrink-0 rounded-full bg-shell px-3.5 py-1.5 text-xs font-semibold text-ink-primary shadow-2xs transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              {isEn ? "Check FX rates" : "Tra cứu tỷ giá"}
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
});

export default FinancialSummarySection;
