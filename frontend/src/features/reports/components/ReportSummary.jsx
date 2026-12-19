import { Info } from "lucide-react";
import { Badge, StatTile } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney, formatPercent } from "@/shared/lib/formatMoney";

export default function ReportSummary({
  tab,
  summary,
  currency = "VND",
  isTruncated = false,
  loadedCount = 0,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const netNum = Number(summary.netDecimal);
  const netSign = netNum > 0 ? "+" : "";

  return (
    <div className="space-y-3">
      {tab === "cashflow" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label={isEn ? "Total Income" : "Tổng thu nhập"}
            value={`+${formatMoney(summary.incomeDecimal, currency, lang)}`}
            valueClassName="text-income"
            sub={isEn ? "Excludes internal transfers" : "Không tính chuyển khoản nội bộ"}
          />
          <StatTile
            label={isEn ? "Total Expenses" : "Tổng chi tiêu"}
            value={`−${formatMoney(summary.expenseDecimal, currency, lang)}`}
            valueClassName="text-expense"
            sub={isEn ? "Converted to base currency" : `Quy đổi theo ${currency}`}
          />
          <StatTile
            label={isEn ? "Net Cash Flow" : "Dòng tiền ròng"}
            value={`${netSign}${formatMoney(summary.netDecimal, currency, lang)}`}
            valueClassName={
              netNum > 0
                ? "text-income"
                : netNum < 0
                  ? "text-expense"
                  : "text-ink-primary"
            }
            badge={
              <Badge
                variant={netNum > 0 ? "income" : netNum < 0 ? "expense" : "neutral"}
                size="sm"
              >
                {netNum > 0
                  ? isEn
                    ? "Surplus"
                    : "Thặng dư"
                  : netNum < 0
                    ? isEn
                      ? "Deficit"
                      : "Thâm hụt"
                    : isEn
                      ? "Balanced"
                      : "Cân bằng"}
              </Badge>
            }
          />
          <StatTile
            label={isEn ? "Savings Rate" : "Tỷ lệ tiết kiệm"}
            value={
              summary.savingsRatePercent !== null
                ? formatPercent(summary.savingsRatePercent, 1, lang)
                : "—"
            }
            sub={
              summary.savingsRatePercent !== null
                ? isEn
                  ? "Net cash flow / Total income"
                  : "Dòng tiền ròng / Tổng thu nhập"
                : isEn
                  ? "Requires income > 0 in this period"
                  : "Cần có thu nhập > 0 trong kỳ"
            }
          />
        </div>
      )}

      {tab === "spending" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatTile
            label={isEn ? "Total Spending" : "Tổng chi tiêu trong kỳ"}
            value={formatMoney(summary.expenseDecimal, currency, lang)}
            valueClassName="text-expense"
            sub={`${summary.expenseCategories.length} ${isEn ? "categories" : "danh mục"}`}
          />
          <StatTile
            label={isEn ? "Top Category" : "Danh mục chi lớn nhất"}
            value={summary.expenseCategories[0]?.label ?? "—"}
            sub={
              summary.expenseCategories[0]
                ? `${formatMoney(summary.expenseCategories[0].amountDecimal, currency, lang)} (${formatPercent(summary.expenseCategories[0].percent, 1, lang)})`
                : isEn
                  ? "No expenses recorded"
                  : "Chưa có khoản chi"
            }
          />
          <StatTile
            label={isEn ? "Top Merchant" : "Đơn vị chi nhiều nhất"}
            value={summary.expenseMerchants[0]?.label ?? "—"}
            sub={
              summary.expenseMerchants[0]
                ? `${formatMoney(summary.expenseMerchants[0].amountDecimal, currency, lang)} · ${summary.expenseMerchants[0].count} ${isEn ? "entries" : "giao dịch"}`
                : isEn
                  ? "No merchant metadata"
                  : "Chưa có dữ liệu đơn vị"
            }
          />
        </div>
      )}

      {tab === "income" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatTile
            label={isEn ? "Total Income" : "Tổng thu nhập trong kỳ"}
            value={formatMoney(summary.incomeDecimal, currency, lang)}
            valueClassName="text-income"
            sub={`${summary.incomeCategories.length} ${isEn ? "categories" : "danh mục"}`}
          />
          <StatTile
            label={isEn ? "Primary Income Category" : "Nhóm thu nhập chính"}
            value={summary.incomeCategories[0]?.label ?? "—"}
            sub={
              summary.incomeCategories[0]
                ? `${formatMoney(summary.incomeCategories[0].amountDecimal, currency, lang)} (${formatPercent(summary.incomeCategories[0].percent, 1, lang)})`
                : isEn
                  ? "No income recorded"
                  : "Chưa có khoản thu"
            }
          />
          <StatTile
            label={isEn ? "Top Income Source" : "Nguồn thu lớn nhất"}
            value={summary.incomeSources[0]?.label ?? "—"}
            sub={
              summary.incomeSources[0]
                ? `${formatMoney(summary.incomeSources[0].amountDecimal, currency, lang)} · ${summary.incomeSources[0].count} ${isEn ? "entries" : "giao dịch"}`
                : isEn
                  ? "No source metadata"
                  : "Chưa có tên nguồn thu"
            }
          />
        </div>
      )}

      {/* Transparent data scope & FX caveats */}
      {(isTruncated || summary.excludedForeignCount > 0) && (
        <div
          role="status"
          className="flex flex-wrap items-start gap-2.5 rounded-[12px] border border-warning-border bg-warning-bg px-4 py-3 text-xs text-warning"
        >
          <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
          <div className="space-y-1">
            {isTruncated && (
              <p>
                {isEn
                  ? `Showing analytics for the latest ${loadedCount.toLocaleString("en-US")} transactions in this range (safety limit). Narrow the date range for complete coverage.`
                  : `Đang thống kê trên ${loadedCount.toLocaleString("vi-VN")} giao dịch gần nhất trong khoảng ngày (giới hạn tải an toàn). Hãy thu hẹp khoảng thời gian để xem đầy đủ.`}
              </p>
            )}
            {summary.excludedForeignCount > 0 && (
              <p>
                {isEn
                  ? `Excluded ${summary.excludedForeignCount} foreign-currency transaction(s) (${summary.missingCurrencies.join(", ")}) because no VCB exchange rate to ${currency} is available.`
                  : `Tạm chưa gộp ${summary.excludedForeignCount} giao dịch ngoại tệ (${summary.missingCurrencies.join(", ")}) do chưa có tỷ giá VCB quy đổi sang ${currency}.`}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
