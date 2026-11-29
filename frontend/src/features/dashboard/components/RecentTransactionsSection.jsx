import { memo } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

const PURPOSE_LABELS = {
  normal: "Chuyển khoản nội bộ",
  internal: "Chuyển khoản nội bộ",
  card_payment: "Thanh toán thẻ tín dụng",
  credit_card_payment: "Thanh toán thẻ tín dụng",
};

const incomeGlyph = (
  <svg
    className="size-3.5 shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M11.5 4.5L4.5 11.5" />
    <path d="M4.5 6.25v5.25H9.75" />
  </svg>
);

const expenseGlyph = (
  <svg
    className="size-3.5 shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4.5 11.5l7-7" />
    <path d="M6.25 4.5h5.25v5.25" />
  </svg>
);

const transferGlyph = (
  <svg
    className="size-3.5 shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 5.5h9.5M10 3l2.5 2.5L10 8" />
    <path d="M13 10.5H3.5M6 8l-2.5 2.5L6 13" />
  </svg>
);

const ENTRY_META = {
  income: {
    label: "Thu nhập",
    badgeClass: "border-income-border bg-income-soft text-income",
    iconBoxClass: "border-income-border bg-income-soft text-income",
    amountClass: "text-income",
    prefix: "+",
    icon: incomeGlyph,
  },
  expense: {
    label: "Chi tiêu",
    badgeClass: "border-expense-border bg-expense-soft text-expense",
    iconBoxClass: "border-expense-border bg-expense-soft text-expense",
    amountClass: "text-expense",
    prefix: "−",
    icon: expenseGlyph,
  },
  transfer: {
    label: "Chuyển khoản",
    badgeClass: "border-transfer-border bg-transfer-soft text-transfer",
    iconBoxClass: "border-transfer-border bg-transfer-soft text-transfer",
    amountClass: "text-ink-primary",
    prefix: "",
    icon: transferGlyph,
  },
};

function RecentListSkeleton() {
  return (
    <div className="divide-y divide-border" aria-busy="true" aria-label="Đang tải giao dịch gần đây">
      {[0, 1, 2, 3, 4].map((idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="size-8 shrink-0 animate-pulse rounded-lg bg-surface-hover" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-44 animate-pulse rounded bg-surface-hover" />
              <div className="h-3 w-56 animate-pulse rounded bg-surface-hover" />
            </div>
          </div>
          <div className="h-4 w-24 shrink-0 animate-pulse rounded bg-surface-hover" />
        </div>
      ))}
    </div>
  );
}

const RecentTransactionsSection = memo(function RecentTransactionsSection({
  items,
  accountById,
  categoryById,
  fallbackCurrency = "VND",
  isLoading,
  isError,
  errorMessage,
  onRetry,
}) {
  return (
    <SectionCard
      title="Giao dịch gần đây"
      subtitle="5 phát sinh mới nhất gồm thu, chi và chuyển khoản"
      actionLabel="Xem tất cả"
      actionTo="/transactions"
    >
      {isLoading ? (
        <RecentListSkeleton />
      ) : isError ? (
        <SectionErrorBlock message={errorMessage} onRetry={onRetry} />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
          <p className="text-sm font-medium text-ink-primary">
            Chưa có giao dịch nào được ghi nhận
          </p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-secondary">
            Bắt đầu ghi chép khoản thu/chi đầu tiên hoặc tải lên bảng sao kê CSV từ ngân hàng để theo dõi dòng tiền.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Link
              to="/transactions"
              className="inline-flex h-8 items-center justify-center rounded-lg border border-brand bg-brand px-3 text-xs font-medium text-white transition-colors hover:border-brand-hover hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Ghi giao dịch
            </Link>
            <Link
              to="/imports"
              className="inline-flex h-8 items-center justify-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-medium text-ink-primary transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Nhập sao kê CSV
            </Link>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => {
            const meta = ENTRY_META[item.entryType] ?? ENTRY_META.expense;

            if (item.entryType === "transfer") {
              const fromAcc = accountById.get(item.fromAccountId);
              const toAcc = accountById.get(item.toAccountId);
              const fromCurrency = fromAcc?.currency_code ?? fallbackCurrency;
              const toCurrency = toAcc?.currency_code ?? fromCurrency;
              const categoryLabel =
                PURPOSE_LABELS[item.purpose] ?? "Chuyển khoản nội bộ";
              const accountRoute = `${fromAcc?.name ?? "Ví nguồn"} sang ${toAcc?.name ?? "Ví đích"}`;
              const titleText =
                item.description?.trim() || categoryLabel;
              const isCrossCurrency =
                fromCurrency !== toCurrency && item.toAmount != null;

              return (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-surface-subtle"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border ${meta.iconBoxClass}`}
                      aria-hidden="true"
                    >
                      {meta.icon}
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-ink-primary">
                          {titleText}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                        >
                          {meta.icon}
                          <span>{meta.label}</span>
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-secondary">
                        <span>{categoryLabel}</span>
                        <span className="text-border-strong" aria-hidden="true">
                          /
                        </span>
                        <span>{accountRoute}</span>
                        <span className="text-border-strong" aria-hidden="true">
                          /
                        </span>
                        <span className="text-ink-muted tabular-nums">
                          {formatDate(item.transactionDate)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={`text-sm font-semibold whitespace-nowrap tabular-nums ${meta.amountClass}`}
                    >
                      {formatMoney(item.amount, fromCurrency)}
                    </p>
                    {isCrossCurrency ? (
                      <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                        Nhận {formatMoney(item.toAmount, toCurrency)}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            }

            const acc = accountById.get(item.accountId);
            const cat = item.categoryId ? categoryById.get(item.categoryId) : null;
            const txCurrency = acc?.currency_code ?? fallbackCurrency;
            const categoryLabel =
              cat?.name ??
              (item.source === "goal"
                ? "Trích quỹ mục tiêu"
                : "Chưa phân loại");
            const titleText =
              item.merchant?.trim() ||
              item.description?.trim() ||
              categoryLabel;
            const secondaryDesc =
              item.merchant?.trim() && item.description?.trim()
                ? item.description.trim()
                : null;

            return (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-surface-subtle"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border ${meta.iconBoxClass}`}
                    aria-hidden="true"
                  >
                    {meta.icon}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-ink-primary">
                        {titleText}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                      >
                        {meta.icon}
                        <span>{meta.label}</span>
                      </span>
                    </div>

                    {secondaryDesc ? (
                      <p className="mt-0.5 truncate text-xs text-ink-secondary">
                        {secondaryDesc}
                      </p>
                    ) : null}

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-secondary">
                      <span>{categoryLabel}</span>
                      <span className="text-border-strong" aria-hidden="true">
                        /
                      </span>
                      <span>{acc?.name ?? "Ví cá nhân"}</span>
                      <span className="text-border-strong" aria-hidden="true">
                        /
                      </span>
                      <span className="text-ink-muted tabular-nums">
                        {formatDate(item.transactionDate)}
                      </span>
                    </div>
                  </div>
                </div>

                <p
                  className={`shrink-0 text-right text-sm font-semibold whitespace-nowrap tabular-nums ${meta.amountClass}`}
                >
                  {meta.prefix}
                  {formatMoney(item.amount, txCurrency)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
});

export default RecentTransactionsSection;
