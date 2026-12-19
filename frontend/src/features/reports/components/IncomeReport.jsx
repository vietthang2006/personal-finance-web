import { Badge, Card } from "@/shared/components";
import {
  CashFlowBarChart,
  DonutBreakdownChart,
  HorizontalRankBarChart,
} from "@/shared/components/charts";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney, formatPercent } from "@/shared/lib/formatMoney";
import ChartEmptyState from "./ChartEmptyState";

export default function IncomeReport({
  periods = [],
  incomeCategories = [],
  incomeSources = [],
  totalIncomeDecimal = "0.00",
  previousIncomeDecimal = null,
  currency = "VND",
  selectedPeriodKey = null,
  selectedCategoryId = null,
  selectedMerchantKey = null,
  onSelectPeriod,
  onSelectCategory,
  onSelectMerchant,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const currentNum = Number(totalIncomeDecimal);
  const prevNum = previousIncomeDecimal !== null ? Number(previousIncomeDecimal) : null;
  const hasComparison = prevNum !== null && prevNum > 0 && currentNum > 0;
  const changePct = hasComparison ? ((currentNum - prevNum) / prevNum) * 100 : null;

  if (currentNum <= 0) {
    return (
      <Card tint="default" padding="md">
        <ChartEmptyState
          title={isEn ? "No income in this period" : "Chưa có khoản thu nhập nào trong kỳ này"}
          description={
            isEn
              ? "Record income transactions or widen the date filter to view income analytics."
              : "Ghi nhận giao dịch thu nhập hoặc mở rộng khoảng thời gian để xem phân tích thu nhập."
          }
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Main Chart: Income Trend + Prior Period Comparison */}
      <Card tint="default" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink-primary sm:text-lg">
              {isEn ? "Income Over Time" : "Xu hướng thu nhập"}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isEn
                ? `Income per period (${currency}). Click a bar to filter transactions.`
                : `Thu nhập theo từng kỳ (${currency}). Nhấn cột để lọc danh sách giao dịch.`}
            </p>
          </div>

          {hasComparison && changePct !== null && (
            <div className="flex items-center gap-2 rounded-[10px] border border-border bg-surface-2 px-3 py-1.5 text-xs">
              <span className="text-ink-muted">
                {isEn ? "vs. prior period:" : "So với kỳ trước:"}
              </span>
              <Badge variant={changePct >= 0 ? "income" : "expense"} size="sm">
                {changePct >= 0 ? "+" : "−"}
                {formatPercent(Math.abs(changePct), 1, lang)}
              </Badge>
              <span className="hidden text-ink-muted tabular-nums sm:inline">
                ({formatMoney(previousIncomeDecimal, currency, lang)})
              </span>
            </div>
          )}
        </div>

        <CashFlowBarChart
          data={periods}
          currency={currency}
          series="income"
          selectedKey={selectedPeriodKey}
          onSelectBucket={(b) =>
            onSelectPeriod(selectedPeriodKey === b.key ? null : b)
          }
        />
      </Card>

      {/* Secondary Row: Category Breakdown + Top Income Sources */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card tint="default" padding="md" className="flex flex-col space-y-4 xl:col-span-6">
          <div>
            <h3 className="text-base font-semibold text-ink-primary">
              {isEn ? "Income by Category" : "Cơ cấu thu nhập theo danh mục"}
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isEn
                ? "Click a segment to filter matching income entries."
                : "Nhấn vào mục bất kỳ để lọc giao dịch thu nhập tương ứng."}
            </p>
          </div>
          <DonutBreakdownChart
            items={incomeCategories.slice(0, 7)}
            totalDecimal={totalIncomeDecimal}
            totalLabel={isEn ? "Total income" : "Tổng thu"}
            currency={currency}
            onSelectSlice={(slice) =>
              onSelectCategory(selectedCategoryId === slice.id ? null : slice)
            }
          />
        </Card>

        <Card tint="default" padding="md" className="space-y-4 xl:col-span-6">
          <div>
            <h3 className="text-base font-semibold text-ink-primary">
              {isEn ? "Top Income Sources" : "Nguồn thu nhập hàng đầu"}
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isEn
                ? "Based on merchant/payer names recorded on income entries."
                : "Tổng hợp từ tên đơn vị / nguồn chi trả của các khoản thu."}
            </p>
          </div>

          {incomeSources.length > 0 ? (
            <HorizontalRankBarChart
              items={incomeSources}
              currency={currency}
              tone="var(--color-income)"
              selectedId={selectedMerchantKey}
              onSelectItem={(item) =>
                onSelectMerchant(selectedMerchantKey === item.id ? null : item)
              }
            />
          ) : (
            <ChartEmptyState
              title={isEn ? "No source names recorded" : "Chưa có tên nguồn thu"}
              description={
                isEn
                  ? "Add merchant/payer names to income transactions to see top sources here."
                  : "Bổ sung tên đơn vị chi trả khi ghi giao dịch thu để xem xếp hạng nguồn thu."
              }
            />
          )}
        </Card>
      </div>
    </div>
  );
}
