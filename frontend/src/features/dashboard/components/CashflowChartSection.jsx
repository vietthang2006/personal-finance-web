import { memo, useMemo, useState } from "react";
import { TrendingUp } from "lucide-react";
import { Avatar, SegmentedControl } from "@/shared/components";
import { CashflowAreaChart } from "@/shared/components/charts";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate, toISODate } from "@/shared/lib/formatDate";
import {
  centsToDecimalString,
  convertAmountToBaseCents,
} from "../decimalMath";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

function parseLocalISODate(iso) {
  if (!iso || typeof iso !== "string") return null;
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return null;
  }
  return new Date(year, month - 1, day);
}

function buildDateRange(startISO, endISO) {
  const start = parseLocalISODate(startISO);
  const end = parseLocalISODate(endISO);
  if (!start || !end || start > end) return [];

  const dates = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  // Giới hạn an toàn tối đa 31 ngày trong cùng 1 tháng
  for (let guard = 0; guard < 35 && cursor <= end; guard += 1) {
    dates.push(toISODate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

function ChartSkeleton() {
  return (
    <div
      className="flex flex-1 flex-col gap-3 px-6 pb-6 pt-1"
      aria-busy="true"
      aria-label="Đang tải biểu đồ dòng tiền"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="h-4 w-36 rounded-full skeleton-shimmer" />
        <div className="h-4 w-44 rounded-full skeleton-shimmer" />
      </div>
      <div className="h-[248px] w-full rounded-2xl skeleton-shimmer" />
    </div>
  );
}

const CashflowChartSection = memo(function CashflowChartSection({
  items = [],
  accountById,
  rateByCurrency,
  currency = "VND",
  monthWindow,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [mode, setMode] = useState("cumulative");

  const { dailyPoints, cumulativePoints, hasActivity } = useMemo(() => {
    const dateKeys = buildDateRange(monthWindow?.startISO, monthWindow?.endISO);
    const byDate = new Map();
    for (let i = 0; i < dateKeys.length; i += 1) {
      byDate.set(dateKeys[i], { incomeCents: 0n, expenseCents: 0n });
    }

    let totalIncomeCents = 0n;
    let totalExpenseCents = 0n;

    for (let i = 0; i < items.length; i += 1) {
      const tx = items[i];
      if (tx.kind !== "income" && tx.kind !== "expense") continue;
      const account = accountById?.get(tx.account_id);
      if (!account) continue;

      const cents = convertAmountToBaseCents(
        tx.amount,
        account.currency_code,
        currency,
        rateByCurrency
      );
      if (cents === null || cents <= 0n) continue;

      const dateKey = String(tx.transaction_date ?? "").slice(0, 10);
      const bucket = byDate.get(dateKey);
      if (!bucket) continue;

      if (tx.kind === "income") {
        bucket.incomeCents += cents;
        totalIncomeCents += cents;
      } else {
        bucket.expenseCents += cents;
        totalExpenseCents += cents;
      }
    }

    let runningIncome = 0n;
    let runningExpense = 0n;
    const daily = [];
    const cumulative = [];

    for (let i = 0; i < dateKeys.length; i += 1) {
      const dateKey = dateKeys[i];
      const bucket = byDate.get(dateKey);
      const dd = dateKey.slice(8, 10);
      const mm = dateKey.slice(5, 7);
      const shortLabel = `${dd}/${mm}`;
      const fullLabel = formatDate(dateKey);

      daily.push({
        dateKey,
        shortLabel,
        fullLabel,
        incomeValue: Number(bucket.incomeCents) / 100,
        expenseValue: Number(bucket.expenseCents) / 100,
        incomeDecimal: centsToDecimalString(bucket.incomeCents),
        expenseDecimal: centsToDecimalString(bucket.expenseCents),
      });

      runningIncome += bucket.incomeCents;
      runningExpense += bucket.expenseCents;

      cumulative.push({
        dateKey,
        shortLabel,
        fullLabel,
        incomeValue: Number(runningIncome) / 100,
        expenseValue: Number(runningExpense) / 100,
        incomeDecimal: centsToDecimalString(runningIncome),
        expenseDecimal: centsToDecimalString(runningExpense),
      });
    }

    return {
      dailyPoints: daily,
      cumulativePoints: cumulative,
      hasActivity: totalIncomeCents > 0n || totalExpenseCents > 0n,
    };
  }, [items, accountById, rateByCurrency, currency, monthWindow?.startISO, monthWindow?.endISO]);

  const subtitle = monthWindow?.rangeLabel
    ? isEn
      ? `Income & expense for ${monthWindow.rangeLabel} (${currency})`
      : `Thu nhập và chi tiêu kỳ ${monthWindow.rangeLabel} (${currency})`
    : isEn
      ? `Monthly cashflow trend (${currency})`
      : `Diễn biến thu chi trong tháng (${currency})`;

  const activeData = mode === "cumulative" ? cumulativePoints : dailyPoints;

  return (
    <SectionCard
      title={isEn ? "Monthly Cashflow" : "Dòng tiền trong tháng"}
      subtitle={subtitle}
      className="h-full"
      headerRight={
        <SegmentedControl
          size="sm"
          options={[
            { value: "cumulative", label: isEn ? "Cumulative" : "Tích lũy" },
            { value: "daily", label: isEn ? "Daily" : "Theo ngày" },
          ]}
          value={mode}
          onChange={setMode}
          ariaLabel={isEn ? "Cashflow chart view mode" : "Chế độ xem biểu đồ dòng tiền"}
        />
      }
    >
      {isLoading ? (
        <ChartSkeleton />
      ) : isError ? (
        <SectionErrorBlock message={errorMessage} onRetry={onRetry} />
      ) : !hasActivity || activeData.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <Avatar
            icon={<TrendingUp strokeWidth={1.75} />}
            tone="brand"
            size="lg"
          />
          <p className="mt-3 text-sm font-medium text-ink-primary">
            {isEn
              ? `No income/expense in ${currency} this month`
              : `Chưa có phát sinh thu/chi bằng ${currency} trong tháng này`}
          </p>
          <p className="mt-1 max-w-sm text-[13px] text-ink-muted">
            {isEn
              ? "When you record income or expense transactions, your cashflow chart will appear here."
              : "Khi bạn ghi nhận giao dịch thu nhập hoặc chi tiêu, biểu đồ diễn biến dòng tiền sẽ hiển thị tại đây."}
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col px-6 pb-6 pt-1">
          <CashflowAreaChart data={activeData} mode={mode} currency={currency} />
        </div>
      )}
    </SectionCard>
  );
});

export default CashflowChartSection;
