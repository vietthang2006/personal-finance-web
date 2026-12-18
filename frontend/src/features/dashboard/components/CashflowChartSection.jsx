import { memo, useMemo, useState } from "react";
import { TrendingUp } from "lucide-react";
import { Avatar, SegmentedControl } from "@/shared/components";
import { CashflowAreaChart } from "@/shared/components/charts";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate } from "@/shared/lib/formatDate";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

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
  dailyCashflow = [],
  currency = "VND",
  period,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [mode, setMode] = useState("cumulative");

  const { dailyPoints, cumulativePoints, hasActivity } = useMemo(() => {
    const raw = Array.isArray(dailyCashflow) ? dailyCashflow : [];
    const daily = [];
    const cumulative = [];
    let anyNonZero = false;

    for (let i = 0; i < raw.length; i += 1) {
      const pt = raw[i];
      const dateKey = String(pt.date ?? "").slice(0, 10);
      const dd = dateKey.slice(8, 10);
      const mm = dateKey.slice(5, 7);
      const shortLabel = dd && mm ? `${dd}/${mm}` : dateKey;
      const fullLabel = formatDate(dateKey);

      const incomeVal = Number(pt.income_base ?? 0);
      const expenseVal = Number(pt.expense_base ?? 0);
      const cumIncomeVal = Number(pt.cumulative_income_base ?? 0);
      const cumExpenseVal = Number(pt.cumulative_expense_base ?? 0);

      if (incomeVal > 0 || expenseVal > 0 || cumIncomeVal > 0 || cumExpenseVal > 0) {
        anyNonZero = true;
      }

      daily.push({
        dateKey,
        shortLabel,
        fullLabel,
        incomeValue: incomeVal,
        expenseValue: expenseVal,
        incomeDecimal: String(pt.income_base ?? "0.00"),
        expenseDecimal: String(pt.expense_base ?? "0.00"),
      });

      cumulative.push({
        dateKey,
        shortLabel,
        fullLabel,
        incomeValue: cumIncomeVal,
        expenseValue: cumExpenseVal,
        incomeDecimal: String(pt.cumulative_income_base ?? "0.00"),
        expenseDecimal: String(pt.cumulative_expense_base ?? "0.00"),
      });
    }

    return {
      dailyPoints: daily,
      cumulativePoints: cumulative,
      hasActivity: anyNonZero,
    };
  }, [dailyCashflow]);

  const rangeLabel =
    period?.start_date && period?.end_date
      ? `${formatDate(period.start_date)} – ${formatDate(period.end_date)}`
      : "";

  const subtitle = rangeLabel
    ? isEn
      ? `Income & expense for ${rangeLabel} (${currency})`
      : `Thu nhập và chi tiêu kỳ ${rangeLabel} (${currency})`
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
