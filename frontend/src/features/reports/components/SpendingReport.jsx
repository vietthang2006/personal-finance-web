import { Card } from "@/shared/components";
import {
  CashFlowBarChart,
  DonutBreakdownChart,
  HorizontalRankBarChart,
} from "@/shared/components/charts";
import { useI18n } from "@/shared/i18n/i18nContext";
import ChartEmptyState from "./ChartEmptyState";

export default function SpendingReport({
  periods = [],
  expenseCategories = [],
  expenseMerchants = [],
  totalExpenseDecimal = "0.00",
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

  const hasSpending = Number(totalExpenseDecimal) > 0;

  if (!hasSpending) {
    return (
      <Card tint="default" padding="md">
        <ChartEmptyState
          title={isEn ? "No expenses in this period" : "Chưa có khoản chi tiêu nào trong kỳ này"}
          description={
            isEn
              ? "Record expense transactions or widen the date filter to analyze your spending."
              : "Ghi nhận giao dịch chi tiêu hoặc mở rộng khoảng thời gian để xem phân tích chi tiêu."
          }
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Main Chart: Spending Trend */}
      <Card tint="default" padding="md" className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-ink-primary sm:text-lg">
            {isEn ? "Spending Trend" : "Xu hướng chi tiêu"}
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {isEn
              ? `Total spending per period (${currency}). Click a bar to filter transactions.`
              : `Tổng chi tiêu theo từng kỳ (${currency}). Nhấn vào cột để lọc danh sách giao dịch.`}
          </p>
        </div>

        <CashFlowBarChart
          data={periods}
          currency={currency}
          series="expense"
          selectedKey={selectedPeriodKey}
          onSelectBucket={(b) =>
            onSelectPeriod(selectedPeriodKey === b.key ? null : b)
          }
        />
      </Card>

      {/* Secondary Row: Donut Breakdown + Ranked Categories */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card tint="default" padding="md" className="flex flex-col space-y-4 xl:col-span-6">
          <div>
            <h3 className="text-base font-semibold text-ink-primary">
              {isEn ? "Spending by Category" : "Cơ cấu chi tiêu theo danh mục"}
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isEn
                ? "Click a slice or legend item to filter transactions."
                : "Nhấn vào lát biểu đồ hoặc chú giải để lọc giao dịch."}
            </p>
          </div>
          <DonutBreakdownChart
            items={expenseCategories.slice(0, 7)}
            totalDecimal={totalExpenseDecimal}
            totalLabel={isEn ? "Total spent" : "Tổng chi"}
            currency={currency}
            onSelectSlice={(slice) =>
              onSelectCategory(selectedCategoryId === slice.id ? null : slice)
            }
          />
        </Card>

        <Card tint="default" padding="md" className="space-y-4 xl:col-span-6">
          <div>
            <h3 className="text-base font-semibold text-ink-primary">
              {isEn ? "Ranked Categories" : "Xếp hạng danh mục chi tiêu"}
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isEn
                ? "Sorted by total spend with transaction count and share."
                : "Sắp xếp giảm dần theo số tiền chi, kèm số giao dịch và tỷ trọng."}
            </p>
          </div>
          <HorizontalRankBarChart
            items={expenseCategories}
            currency={currency}
            selectedId={selectedCategoryId}
            onSelectItem={(item) =>
              onSelectCategory(selectedCategoryId === item.id ? null : item)
            }
          />
        </Card>
      </div>

      {/* Top Merchants */}
      {expenseMerchants.length > 0 && (
        <Card tint="default" padding="md" className="space-y-4">
          <div>
            <h3 className="text-base font-semibold text-ink-primary">
              {isEn ? "Top Merchants" : "Đơn vị / Đối tác chi nhiều nhất"}
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isEn
                ? "Aggregated from transactions with merchant details. Click to drill down."
                : "Tổng hợp từ các giao dịch có tên đơn vị. Nhấn vào từng dòng để xem giao dịch."}
            </p>
          </div>
          <HorizontalRankBarChart
            items={expenseMerchants}
            currency={currency}
            selectedId={selectedMerchantKey}
            onSelectItem={(item) =>
              onSelectMerchant(selectedMerchantKey === item.id ? null : item)
            }
          />
        </Card>
      )}
    </div>
  );
}
