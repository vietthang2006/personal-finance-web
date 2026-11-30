import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ReceiptText,
} from "lucide-react";
import { Avatar } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate, toISODate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

function getPurposeLabel(purpose, isEn) {
  const map = {
    normal: isEn ? "Internal transfer" : "Chuyển khoản nội bộ",
    internal: isEn ? "Internal transfer" : "Chuyển khoản nội bộ",
    card_payment: isEn ? "Credit card payment" : "Thanh toán thẻ tín dụng",
    credit_card_payment: isEn ? "Credit card payment" : "Thanh toán thẻ tín dụng",
  };
  return map[purpose] ?? (isEn ? "Internal transfer" : "Chuyển khoản nội bộ");
}

const ENTRY_META = {
  income: {
    viLabel: "Thu nhập",
    enLabel: "Income",
    tone: "income",
    amountClass: "text-income",
    prefix: "+",
    Icon: ArrowDownLeft,
  },
  expense: {
    viLabel: "Chi tiêu",
    enLabel: "Expense",
    tone: "expense",
    amountClass: "text-expense",
    prefix: "−",
    Icon: ArrowUpRight,
  },
  transfer: {
    viLabel: "Chuyển khoản",
    enLabel: "Transfer",
    tone: "transfer",
    amountClass: "text-transfer",
    prefix: "",
    Icon: ArrowLeftRight,
  },
};

function formatDateGroupLabel(dateStr, todayISO, yesterdayISO, isEn) {
  if (!dateStr) return isEn ? "Other" : "Khác";
  if (dateStr === todayISO) return isEn ? "Today" : "Hôm nay";
  if (dateStr === yesterdayISO) return isEn ? "Yesterday" : "Hôm qua";
  return formatDate(dateStr);
}

function RecentListSkeleton() {
  return (
    <div
      className="space-y-3 px-6 pb-6 pt-2"
      aria-busy="true"
      aria-label="Đang tải giao dịch gần đây"
    >
      <div className="h-3.5 w-24 rounded-full skeleton-shimmer" />
      {[0, 1, 2, 3, 4].map((idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 rounded-2xl p-2.5">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="size-10 shrink-0 rounded-full skeleton-shimmer" />
            <div className="space-y-2">
              <div className="h-4 w-44 rounded-full skeleton-shimmer" />
              <div className="h-3 w-36 rounded-full skeleton-shimmer" />
            </div>
          </div>
          <div className="space-y-1.5 text-right">
            <div className="ml-auto h-4 w-24 rounded-full skeleton-shimmer" />
            <div className="ml-auto h-3 w-14 rounded-full skeleton-shimmer" />
          </div>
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
  const { lang } = useI18n();
  const isEn = lang === "en";
  const groupedItems = useMemo(() => {
    const now = new Date();
    const todayISO = toISODate(now);
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const yesterdayISO = toISODate(yesterday);

    const groups = [];
    const byDate = new Map();

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      const key = item.transactionDate || "unknown";
      let group = byDate.get(key);
      if (!group) {
        group = {
          dateKey: key,
          label: formatDateGroupLabel(
            item.transactionDate,
            todayISO,
            yesterdayISO,
            isEn
          ),
          entries: [],
        };
        byDate.set(key, group);
        groups.push(group);
      }
      group.entries.push(item);
    }

    return groups;
  }, [items, isEn]);

  return (
    <SectionCard
      title={isEn ? "Recent Transactions" : "Giao dịch gần đây"}
      subtitle={
        isEn
          ? "Latest 5 entries across income, expenses, and transfers"
          : "5 phát sinh mới nhất gồm thu, chi và chuyển khoản"
      }
      actionLabel={isEn ? "View all" : "Xem tất cả"}
      actionTo="/transactions"
      className="h-full"
    >
      {isLoading ? (
        <RecentListSkeleton />
      ) : isError ? (
        <SectionErrorBlock message={errorMessage} onRetry={onRetry} />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 pb-10 pt-6 text-center">
          <Avatar
            icon={<ReceiptText strokeWidth={1.75} />}
            tone="brand"
            size="lg"
            className="mb-3"
          />
          <p className="text-sm font-semibold text-ink-primary">
            {isEn ? "No transactions recorded yet" : "Chưa có giao dịch nào được ghi nhận"}
          </p>
          <p className="mt-1 max-w-md text-[13px] leading-relaxed text-ink-secondary">
            {isEn
              ? "Record your first income/expense or import a CSV bank statement."
              : "Bắt đầu ghi khoản thu/chi đầu tiên hoặc nhập sao kê CSV từ ngân hàng."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              to="/transactions"
              className="inline-flex h-9 items-center justify-center rounded-full bg-brand-gradient px-4 text-[13px] font-semibold text-white shadow-glow transition-[background-color,box-shadow] duration-200 hover:bg-brand-gradient-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              {isEn ? "Add transaction" : "Ghi giao dịch"}
            </Link>
            <Link
              to="/imports"
              className="inline-flex h-9 items-center justify-center rounded-full bg-brand-100 px-4 text-[13px] font-semibold text-brand-700 transition-colors duration-200 hover:bg-brand-200/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              {isEn ? "Import CSV statement" : "Nhập sao kê CSV"}
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5 px-4 pb-6 pt-2 sm:px-5">
          {groupedItems.map((group) => (
            <div key={group.dateKey}>
              <p className="mb-1.5 px-2.5 text-xs font-medium text-ink-muted tabular-nums">
                {group.label}
              </p>

              <ul className="space-y-1">
                {group.entries.map((item) => {
                  const meta = ENTRY_META[item.entryType] ?? ENTRY_META.expense;
                  const TypeIcon = meta.Icon;

                  if (item.entryType === "transfer") {
                    const fromAcc = accountById.get(item.fromAccountId);
                    const toAcc = accountById.get(item.toAccountId);
                    const fromCurrency = fromAcc?.currency_code ?? fallbackCurrency;
                    const toCurrency = toAcc?.currency_code ?? fromCurrency;
                    const categoryLabel = getPurposeLabel(item.purpose, isEn);
                    const accountRoute = `${fromAcc?.name ?? (isEn ? "Source wallet" : "Ví nguồn")} → ${toAcc?.name ?? (isEn ? "Destination wallet" : "Ví đích")}`;
                    const titleText = item.description?.trim() || categoryLabel;
                    const isCrossCurrency =
                      fromCurrency !== toCurrency && item.toAmount != null;

                    return (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-2xl px-2.5 py-3 transition-colors duration-200 hover:bg-shell"
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <Avatar
                            icon={<TypeIcon strokeWidth={1.85} />}
                            tone={meta.tone}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink-primary">
                              {titleText}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-ink-muted">
                              {categoryLabel} · {accountRoute}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <p
                            className={`text-[15px] font-semibold whitespace-nowrap tabular-nums ${meta.amountClass}`}
                          >
                            {formatMoney(item.amount, fromCurrency)}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                            {isCrossCurrency
                              ? `${isEn ? "Received" : "Nhận"} ${formatMoney(item.toAmount, toCurrency)}`
                              : isEn
                                ? meta.enLabel
                                : meta.viLabel}
                          </p>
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
                      ? isEn
                        ? "Goal contribution"
                        : "Trích quỹ mục tiêu"
                      : item.entryType === "expense"
                        ? isEn
                          ? "Expense"
                          : "Chi tiêu"
                        : isEn
                          ? "Income"
                          : "Thu nhập");
                  const merchantText = item.merchant?.trim() || "";
                  const subParts = [];
                  if (merchantText) subParts.push(merchantText);
                  subParts.push(acc?.name ?? (isEn ? "Personal wallet" : "Ví cá nhân"));

                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-2xl px-2.5 py-3 transition-colors duration-200 hover:bg-shell"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <Avatar
                          icon={<TypeIcon strokeWidth={1.85} />}
                          tone={meta.tone}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink-primary">
                            {categoryLabel}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-ink-muted">
                            {subParts.join(" · ")}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p
                          className={`text-[15px] font-semibold whitespace-nowrap tabular-nums ${meta.amountClass}`}
                        >
                          {meta.prefix}
                          {formatMoney(item.amount, txCurrency)}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {isEn ? meta.enLabel : meta.viLabel}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
});

export default RecentTransactionsSection;
