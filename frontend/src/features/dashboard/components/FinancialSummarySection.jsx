import { memo } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";

const walletIcon = (
  <svg
    className="size-4 text-ink-secondary"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="2" y="3.5" width="12" height="9.5" rx="1.75" />
    <path d="M10.5 8.25h3.5" />
  </svg>
);

const inflowIcon = (
  <svg
    className="size-4 text-income"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M11.5 4.5L4.5 11.5" />
    <path d="M4.5 6v5.5H10" />
  </svg>
);

const outflowIcon = (
  <svg
    className="size-4 text-expense"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4.5 11.5l7-7" />
    <path d="M6 4.5h5.5V10" />
  </svg>
);

const balanceScaleIcon = (
  <svg
    className="size-4 text-brand"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M2.5 11.5L6 8l2.5 2.5L13.5 5" />
    <path d="M10.5 5h3v3" />
  </svg>
);

function KpiCellSkeleton() {
  return (
    <div className="space-y-2.5 bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="h-3.5 w-28 animate-pulse rounded bg-surface-hover" />
        <div className="size-4 animate-pulse rounded bg-surface-hover" />
      </div>
      <div className="h-7 w-40 animate-pulse rounded bg-surface-hover" />
      <div className="h-3 w-32 animate-pulse rounded bg-surface-hover" />
    </div>
  );
}

function NetStatusBadge({ netSign }) {
  if (netSign > 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-income-border bg-income-soft px-2 py-0.5 text-[11px] font-medium text-income">
        <span aria-hidden="true">+</span>
        <span>Thặng dư</span>
      </span>
    );
  }
  if (netSign < 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-expense-border bg-expense-soft px-2 py-0.5 text-[11px] font-medium text-expense">
        <span aria-hidden="true">−</span>
        <span>Chi vượt thu</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
      Cân bằng
    </span>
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
  const activeAccounts = accountsSummary?.activeAccounts ?? [];
  const missingRateCount = accountsSummary?.missingRateCount ?? 0;
  const hasLiabilities = accountsSummary?.hasLiabilities ?? false;
  const netWorthNegative = accountsSummary?.netWorthNegative ?? false;

  const limitationNotes = [];
  if (missingRateCount > 0) {
    limitationNotes.push(
      `${missingRateCount} ví ngoại tệ chưa có tỷ giá quy đổi sang ${currency} nên chưa cộng vào tổng số dư.`
    );
  }
  if (cashflow && cashflow.foreignCurrencyCount > 0) {
    limitationNotes.push(
      `Chưa cộng ${cashflow.foreignCurrencyCount} giao dịch ngoại tệ (${cashflow.foreignCurrencies.join(", ")}) vào thu/chi tháng này vì backend chưa có API quy đổi dòng tiền theo ngày giao dịch.`
    );
  }
  if (isCashflowTruncated) {
    limitationNotes.push(
      "Số liệu thu/chi tháng chỉ tổng hợp tối đa 500 giao dịch gần nhất do giới hạn phân trang của API hiện tại."
    );
  }

  return (
    <section aria-label="Tóm tắt tài chính" className="space-y-2.5">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border shadow-xs sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Tổng số dư ròng các ví/tài khoản */}
        {accountsLoading ? (
          <KpiCellSkeleton />
        ) : accountsError ? (
          <div className="flex flex-col justify-between gap-3 bg-surface p-5">
            <div>
              <p className="text-xs font-medium text-ink-secondary">
                Tổng số dư các ví
              </p>
              <p className="mt-1.5 text-xs text-danger">
                Không tải được số dư tài khoản.
              </p>
            </div>
            <div>
              <Button variant="secondary" size="sm" onClick={onRetryAccounts}>
                Thử lại
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col justify-between bg-surface p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink-secondary">
                  Tổng số dư ròng
                </p>
                <div className="flex items-center gap-1.5">
                  <span className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-secondary">
                    {currency}
                  </span>
                  {walletIcon}
                </div>
              </div>

              <p
                className={[
                  "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
                  netWorthNegative ? "text-expense" : "text-ink-primary",
                ].join(" ")}
              >
                {activeAccounts.length === 0
                  ? formatMoney("0.00", currency)
                  : formatMoney(accountsSummary?.netWorthBase, currency)}
              </p>
            </div>

            <div className="mt-2.5 text-xs text-ink-muted">
              {activeAccounts.length === 0 ? (
                <span>
                  Chưa có ví hoạt động.{" "}
                  <Link
                    to="/accounts"
                    className="font-medium text-brand hover:underline"
                  >
                    Tạo ví đầu tiên
                  </Link>
                </span>
              ) : hasLiabilities ? (
                <p className="tabular-nums">
                  Tài sản: {formatMoney(accountsSummary?.totalAssetsBase, currency)}
                  {" · "}
                  Dư nợ thẻ:{" "}
                  <span className="font-medium text-expense">
                    −{formatMoney(accountsSummary?.totalLiabilitiesBase, currency)}
                  </span>
                </p>
              ) : (
                <p className="tabular-nums">
                  Tính trên {activeAccounts.length} ví đang hoạt động (quy đổi{" "}
                  {currency})
                </p>
              )}
            </div>
          </div>
        )}

        {/* KPI 2: Thu nhập trong tháng */}
        {cashflowLoading || accountsLoading ? (
          <KpiCellSkeleton />
        ) : cashflowError ? (
          <div className="flex flex-col justify-between gap-3 bg-surface p-5">
            <div>
              <p className="text-xs font-medium text-ink-secondary">
                Thu nhập trong tháng
              </p>
              <p className="mt-1.5 text-xs text-danger">
                Không tải được giao dịch tháng này.
              </p>
            </div>
            <div>
              <Button variant="secondary" size="sm" onClick={onRetryCashflow}>
                Thử lại
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col justify-between bg-surface p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink-secondary">
                  Thu nhập trong tháng
                </p>
                {inflowIcon}
              </div>

              <p className="mt-2 text-2xl font-semibold tracking-tight text-income tabular-nums">
                {formatMoney(cashflow?.incomeDecimal ?? "0.00", currency)}
              </p>
            </div>

            <p className="mt-2.5 text-xs text-ink-muted tabular-nums">
              Kỳ {monthWindow.rangeLabel}
            </p>
          </div>
        )}

        {/* KPI 3: Chi tiêu trong tháng */}
        {cashflowLoading || accountsLoading ? (
          <KpiCellSkeleton />
        ) : cashflowError ? (
          <div className="flex flex-col justify-between gap-3 bg-surface p-5">
            <div>
              <p className="text-xs font-medium text-ink-secondary">
                Chi tiêu trong tháng
              </p>
              <p className="mt-1.5 text-xs text-danger">
                Không tải được chi tiêu tháng này.
              </p>
            </div>
            <div>
              <Button variant="secondary" size="sm" onClick={onRetryCashflow}>
                Thử lại
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col justify-between bg-surface p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink-secondary">
                  Chi tiêu trong tháng
                </p>
                {outflowIcon}
              </div>

              <p className="mt-2 text-2xl font-semibold tracking-tight text-expense tabular-nums">
                {formatMoney(cashflow?.expenseDecimal ?? "0.00", currency)}
              </p>
            </div>

            <p className="mt-2.5 text-xs text-ink-muted tabular-nums">
              Kỳ {monthWindow.rangeLabel}
            </p>
          </div>
        )}

        {/* KPI 4: Chênh lệch thu – chi trong tháng */}
        {cashflowLoading || accountsLoading ? (
          <KpiCellSkeleton />
        ) : cashflowError ? (
          <div className="flex flex-col justify-between gap-3 bg-surface p-5">
            <div>
              <p className="text-xs font-medium text-ink-secondary">
                Chênh lệch thu – chi
              </p>
              <p className="mt-1.5 text-xs text-danger">
                Chưa thể tính chênh lệch tháng này.
              </p>
            </div>
            <div>
              <Button variant="secondary" size="sm" onClick={onRetryCashflow}>
                Thử lại
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col justify-between bg-surface p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink-secondary">
                  Chênh lệch thu – chi
                </p>
                {balanceScaleIcon}
              </div>

              <p
                className={[
                  "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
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

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-ink-muted tabular-nums">
                {monthWindow.monthLabel}
              </span>
              <NetStatusBadge netSign={cashflow?.netSign ?? 0} />
            </div>
          </div>
        )}
      </div>

      {limitationNotes.length > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs text-ink-secondary"
        >
          <ul className="list-inside list-disc space-y-0.5">
            {limitationNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          {missingRateCount > 0 ? (
            <Link
              to="/accounts"
              className="shrink-0 font-medium text-brand hover:underline"
            >
              Đồng bộ tỷ giá tại trang Ví
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
});

export default FinancialSummarySection;
