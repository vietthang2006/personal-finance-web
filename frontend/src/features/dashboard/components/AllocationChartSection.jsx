import { memo, useMemo, useState } from "react";
import { PieChart } from "lucide-react";
import { Avatar, SegmentedControl } from "@/shared/components";
import { DonutBreakdownChart } from "@/shared/components/charts";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  centsToDecimalString,
  convertAmountToBaseCents,
  decimalToCents,
} from "../decimalMath";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

function getAccountKindLabel(kind, isEn) {
  const map = {
    cash: isEn ? "Cash" : "Tiền mặt",
    bank: isEn ? "Bank" : "Ngân hàng",
    e_wallet: isEn ? "E-wallet" : "Ví điện tử",
    savings: isEn ? "Savings" : "Tiết kiệm",
    credit_card: isEn ? "Credit card" : "Thẻ tín dụng",
  };
  return map[kind] || (isEn ? "Other account" : "Tài khoản khác");
}

function computePercent(cents, totalCents) {
  if (totalCents <= 0n || cents <= 0n) return 0;
  return Number((cents * 10000n) / totalCents) / 100;
}

function AllocationSkeleton() {
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-5 px-6 pb-6 pt-2 sm:flex-row"
      aria-busy="true"
      aria-label="Đang tải biểu đồ cơ cấu"
    >
      <div className="size-[188px] shrink-0 rounded-full skeleton-shimmer" />
      <div className="w-full flex-1 space-y-2.5">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="h-8 w-full rounded-xl skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
}

const AllocationChartSection = memo(function AllocationChartSection({
  transactions = [],
  accounts = [],
  accountById,
  rateByCurrency,
  categoryById,
  currency = "VND",
  monthLabel = "",
  isLoadingTx,
  isErrorTx,
  errorTxMessage,
  onRetryTx,
  isLoadingAccounts,
  isErrorAccounts,
  errorAccountsMessage,
  onRetryAccounts,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [mode, setMode] = useState("expense");

  const expenseBreakdown = useMemo(() => {
    const totals = new Map();
    let totalCents = 0n;

    for (let i = 0; i < transactions.length; i += 1) {
      const tx = transactions[i];
      if (tx.kind !== "expense") continue;
      const account = accountById?.get(tx.account_id);
      if (!account) continue;

      const cents = convertAmountToBaseCents(
        tx.amount,
        account.currency_code,
        currency,
        rateByCurrency
      );
      if (cents === null || cents <= 0n) continue;

      let key;
      let label;
      if (tx.category_id && categoryById?.has(tx.category_id)) {
        key = String(tx.category_id);
        label = categoryById.get(tx.category_id).name;
      } else if (tx.source === "goal") {
        key = "__goal__";
        label = isEn ? "Goal contribution" : "Trích quỹ mục tiêu";
      } else {
        key = "__uncategorized__";
        label = isEn ? "Uncategorized" : "Chưa phân loại";
      }

      const prev = totals.get(key);
      if (prev) {
        prev.cents += cents;
      } else {
        totals.set(key, { id: key, label, cents });
      }
      totalCents += cents;
    }

    const sorted = Array.from(totals.values()).sort((a, b) =>
      a.cents === b.cents ? 0 : b.cents > a.cents ? 1 : -1
    );

    let grouped = sorted;
    if (sorted.length > 5) {
      const topFive = sorted.slice(0, 5);
      let otherCents = 0n;
      for (let i = 5; i < sorted.length; i += 1) {
        otherCents += sorted[i].cents;
      }
      grouped = [
        ...topFive,
        {
          id: "__other__",
          label: isEn ? "Other categories" : "Danh mục khác",
          cents: otherCents,
        },
      ];
    }

    const items = grouped.map((entry) => ({
      id: entry.id,
      label: entry.label,
      amountDecimal: centsToDecimalString(entry.cents),
      percent: computePercent(entry.cents, totalCents),
    }));

    return {
      items,
      totalDecimal: centsToDecimalString(totalCents),
      hasData: totalCents > 0n,
    };
  }, [transactions, accountById, rateByCurrency, categoryById, currency, isEn]);

  const assetBreakdown = useMemo(() => {
    const totals = new Map();
    let totalCents = 0n;

    for (let i = 0; i < accounts.length; i += 1) {
      const acc = accounts[i];
      if (acc.is_archived) continue;

      const rawBalanceCents = decimalToCents(acc.current_balance);
      if (rawBalanceCents === null || rawBalanceCents <= 0n) continue;

      let convertedCents = null;
      if (acc.balance_base !== null && acc.balance_base !== undefined) {
        convertedCents = decimalToCents(acc.balance_base);
      } else if (acc.currency_code === currency) {
        convertedCents = rawBalanceCents;
      }

      if (convertedCents === null || convertedCents <= 0n) continue;

      const kindKey = acc.kind || "other";
      const label = getAccountKindLabel(kindKey, isEn);

      const prev = totals.get(kindKey);
      if (prev) {
        prev.cents += convertedCents;
      } else {
        totals.set(kindKey, { id: kindKey, label, cents: convertedCents });
      }
      totalCents += convertedCents;
    }

    const sorted = Array.from(totals.values()).sort((a, b) =>
      a.cents === b.cents ? 0 : b.cents > a.cents ? 1 : -1
    );

    const items = sorted.map((entry) => ({
      id: entry.id,
      label: entry.label,
      amountDecimal: centsToDecimalString(entry.cents),
      percent: computePercent(entry.cents, totalCents),
    }));

    return {
      items,
      totalDecimal: centsToDecimalString(totalCents),
      hasData: totalCents > 0n,
    };
  }, [accounts, currency, isEn]);

  const isExpenseMode = mode === "expense";
  const isLoading = isExpenseMode ? isLoadingTx : isLoadingAccounts;
  const isError = isExpenseMode ? isErrorTx : isErrorAccounts;
  const errorMessage = isExpenseMode ? errorTxMessage : errorAccountsMessage;
  const onRetry = isExpenseMode ? onRetryTx : onRetryAccounts;
  const activeBreakdown = isExpenseMode ? expenseBreakdown : assetBreakdown;

  const title = isExpenseMode
    ? isEn
      ? "Expense Breakdown"
      : "Cơ cấu chi tiêu"
    : isEn
      ? "Asset Allocation"
      : "Phân bổ tài sản";
  const subtitle = isExpenseMode
    ? isEn
      ? `By category in ${monthLabel || "this month"} (${currency})`
      : `Theo danh mục trong ${monthLabel || "tháng này"} (${currency})`
    : isEn
      ? `Positive assets by wallet type (${currency})`
      : `Tài sản dương theo loại ví (quy đổi ${currency})`;

  return (
    <SectionCard
      title={title}
      subtitle={subtitle}
      className="h-full"
      headerRight={
        <SegmentedControl
          size="sm"
          options={[
            { value: "expense", label: isEn ? "Expense" : "Chi tiêu" },
            { value: "assets", label: isEn ? "Assets" : "Tài sản" },
          ]}
          value={mode}
          onChange={setMode}
          ariaLabel={isEn ? "Financial breakdown view" : "Chế độ xem cơ cấu tài chính"}
        />
      }
    >
      {isLoading ? (
        <AllocationSkeleton />
      ) : isError ? (
        <SectionErrorBlock message={errorMessage} onRetry={onRetry} />
      ) : !activeBreakdown.hasData ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <Avatar
            icon={<PieChart strokeWidth={1.75} />}
            tone="brand"
            size="lg"
          />
          <p className="mt-3 text-sm font-medium text-ink-primary">
            {isExpenseMode
              ? isEn
                ? `No expenses in ${currency} this month`
                : `Chưa có khoản chi bằng ${currency} trong tháng này`
              : isEn
                ? "No wallets with positive balance yet"
                : "Chưa có ví nào có số dư dương"}
          </p>
          <p className="mt-1 max-w-xs text-[13px] text-ink-muted">
            {isExpenseMode
              ? isEn
                ? "Expense breakdown by category will appear automatically once you record expenses."
                : "Tỷ trọng chi tiêu theo từng danh mục sẽ tự động tổng hợp khi có phát sinh."
              : isEn
                ? "Add balance to cash, bank, or savings wallets to see your allocation."
                : "Thêm số dư vào ví tiền mặt, ngân hàng hoặc tiết kiệm để xem tỷ lệ phân bổ."}
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col px-6 pb-6 pt-2">
          <DonutBreakdownChart
            items={activeBreakdown.items}
            totalDecimal={activeBreakdown.totalDecimal}
            totalLabel={
              isExpenseMode
                ? isEn
                  ? "Total expense"
                  : "Tổng chi"
                : isEn
                  ? "Total assets"
                  : "Tài sản dương"
            }
            currency={currency}
          />
        </div>
      )}
    </SectionCard>
  );
});

export default AllocationChartSection;
