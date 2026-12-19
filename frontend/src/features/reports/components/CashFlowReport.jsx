import { Card, SegmentedControl } from "@/shared/components";
import { CashFlowBarChart } from "@/shared/components/charts";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";
import CashFlowSankeyCard from "./CashFlowSankeyCard";
import ChartEmptyState from "./ChartEmptyState";

export default function CashFlowReport({
  sankeyAggregated,
  fromDate,
  toDate,
  groupBy = "category_sub",
  onGroupByChange,
  topN = 8,
  onTopNChange,
  selectedSankeyNode = null,
  onSelectSankeyNode,
  periods = [],
  currency = "VND",
  chartMode = "grouped",
  onChartModeChange,
  selectedPeriodKey = null,
  onSelectPeriod,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  return (
    <div className="space-y-6">
      {/* Primary Centerpiece: Interactive Cash Flow Sankey Diagram */}
      <CashFlowSankeyCard
        aggregated={sankeyAggregated}
        fromDate={fromDate}
        toDate={toDate}
        groupBy={groupBy}
        onGroupByChange={onGroupByChange}
        topN={topN}
        onTopNChange={onTopNChange}
        selectedNode={selectedSankeyNode}
        onSelectNode={onSelectSankeyNode}
      />

      {/* Secondary Visualization: Grouped / Stacked Cash Flow Over Time */}
      <Card tint="default" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink-primary sm:text-lg">
              {isEn ? "Cash Flow Over Time" : "Dòng tiền theo thời gian"}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isEn
                ? `Income vs. expenses in ${currency}. Click any bar to inspect transactions for that period.`
                : `So sánh thu nhập và chi tiêu (${currency}). Nhấn vào một cột để xem giao dịch trong kỳ đó.`}
            </p>
          </div>

          <SegmentedControl
            size="sm"
            ariaLabel={isEn ? "Chart mode" : "Kiểu biểu đồ"}
            value={chartMode}
            onChange={onChartModeChange}
            options={[
              { value: "grouped", label: isEn ? "Grouped" : "Nhóm cột" },
              { value: "stacked", label: isEn ? "Stacked" : "Xếp chồng" },
            ]}
          />
        </div>

        {periods.length === 0 ? (
          <ChartEmptyState
            title={isEn ? "No cash flow data in this range" : "Chưa có dữ liệu dòng tiền trong khoảng này"}
            description={
              isEn
                ? "Try expanding the date range or clearing active wallet/category filters."
                : "Hãy mở rộng khoảng thời gian hoặc xóa bớt bộ lọc ví/danh mục."
            }
          />
        ) : (
          <CashFlowBarChart
            data={periods}
            currency={currency}
            mode={chartMode}
            series="both"
            selectedKey={selectedPeriodKey}
            onSelectBucket={(b) =>
              onSelectPeriod(selectedPeriodKey === b.key ? null : b)
            }
          />
        )}
      </Card>

      {/* Period-by-Period Breakdown Table */}
      {periods.length > 0 && (
        <Card tint="default" padding="none">
          <div className="border-b border-border-soft px-5 py-4">
            <h3 className="text-sm font-semibold text-ink-primary">
              {isEn ? "Period Breakdown" : "Tổng hợp theo từng kỳ"}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-soft bg-surface-2 text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">{isEn ? "Period" : "Kỳ"}</th>
                  <th className="px-4 py-3 text-right font-medium">{isEn ? "Income" : "Thu nhập"}</th>
                  <th className="px-4 py-3 text-right font-medium">{isEn ? "Expenses" : "Chi tiêu"}</th>
                  <th className="px-5 py-3 text-right font-medium">{isEn ? "Net Cash Flow" : "Dòng tiền ròng"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft">
                {periods.map((p) => {
                  const isSelected = selectedPeriodKey === p.key;
                  const netNum = Number(p.netDecimal);
                  return (
                    <tr
                      key={p.key}
                      onClick={() => onSelectPeriod(isSelected ? null : p)}
                      className={[
                        "cursor-pointer transition-colors",
                        isSelected ? "bg-brand-soft/60" : "hover:bg-surface-2",
                      ].join(" ")}
                    >
                      <td className="px-5 py-3 font-medium text-ink-primary">
                        {p.fullLabel}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-income tabular-nums">
                        +{formatMoney(p.incomeDecimal, currency, lang)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-expense tabular-nums">
                        −{formatMoney(p.expenseDecimal, currency, lang)}
                      </td>
                      <td
                        className={[
                          "px-5 py-3 text-right font-semibold tabular-nums",
                          netNum > 0
                            ? "text-income"
                            : netNum < 0
                              ? "text-expense"
                              : "text-ink-primary",
                        ].join(" ")}
                      >
                        {netNum > 0 ? "+" : ""}
                        {formatMoney(p.netDecimal, currency, lang)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
