import { useMemo, useState } from "react";
import { AlertTriangle, Info, MoveHorizontal, Sparkles, X } from "lucide-react";
import { Badge, Button, Card, SegmentedControl } from "@/shared/components";
import { SankeyChart } from "@/shared/components/charts";
import { useI18n } from "@/shared/i18n/i18nContext";
import { buildCashFlowGraph } from "../lib/buildCashFlowGraph";
import { formatCashFlowMoney, formatSharePercent } from "../lib/cashFlowFormatters";
import ChartEmptyState from "./ChartEmptyState";
import SankeyTooltip from "./SankeyTooltip";

const GROUP_OPTIONS_VI = [
  { value: "category_sub", label: "Danh mục & con" },
  { value: "category", label: "Danh mục" },
  { value: "account", label: "Ví" },
  { value: "merchant", label: "Đối tác" },
];

const GROUP_OPTIONS_EN = [
  { value: "category_sub", label: "Categories & sub" },
  { value: "category", label: "Categories" },
  { value: "account", label: "Wallets" },
  { value: "merchant", label: "Merchants" },
];

const TOP_N_OPTIONS = [
  { value: 6, label: "Top 6" },
  { value: 10, label: "Top 10" },
  { value: 0, label: "Tất cả" },
];

export default function CashFlowSankeyCard({
  aggregated,
  fromDate,
  toDate,
  groupBy = "category_sub",
  onGroupByChange,
  topN = 8,
  onTopNChange,
  selectedNode = null,
  onSelectNode,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [hover, setHover] = useState(null);

  const graph = useMemo(
    () => buildCashFlowGraph(aggregated, { lang }),
    [aggregated, lang]
  );

  const currency = aggregated?.displayCurrency || "VND";

  function handleNodeClick(node) {
    if (!onSelectNode) return;
    if (selectedNode?.id === node.id) {
      onSelectNode(null);
    } else {
      onSelectNode(node);
    }
  }

  return (
    <Card tint="default" padding="md" className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-ink-primary sm:text-lg">
              {isEn ? "Cash Flow Diagram" : "Sơ đồ dòng tiền"}
            </h2>
            <Badge variant="neutral" size="sm">
              {currency}
            </Badge>
            {aggregated?.mode === "surplus" && aggregated.surplusCents > 0n && (
              <Badge variant="income" size="sm">
                {isEn ? "Surplus" : "Thặng dư"} +
                {formatCashFlowMoney(aggregated.surplusDecimal, currency, lang, true)}
              </Badge>
            )}
            {aggregated?.mode === "deficit" && (
              <Badge variant="expense" size="sm">
                {isEn ? "Deficit" : "Chi vượt thu"} −
                {formatCashFlowMoney(aggregated.deficitDecimal, currency, lang, true)}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {fromDate} → {toDate} ·{" "}
            {isEn
              ? "Hover any flow or click a node to inspect matching transactions below."
              : "Di chuột để xem tỷ trọng hoặc nhấn vào một nhánh để lọc giao dịch bên dưới."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            size="sm"
            ariaLabel={isEn ? "Group by" : "Nhóm theo"}
            value={groupBy}
            onChange={(val) => {
              onSelectNode?.(null);
              onGroupByChange?.(val);
            }}
            options={isEn ? GROUP_OPTIONS_EN : GROUP_OPTIONS_VI}
          />

          <select
            aria-label={isEn ? "Maximum categories" : "Số nhánh tối đa"}
            value={topN}
            onChange={(e) => {
              onSelectNode?.(null);
              onTopNChange?.(Number(e.target.value));
            }}
            className="h-8 rounded-[8px] border border-border bg-surface-2 px-2.5 text-xs font-medium text-ink-primary focus:border-border-focus focus:bg-surface-1 focus:outline-none"
          >
            {TOP_N_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.value === 0 ? (isEn ? "All" : "Tất cả") : opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Deficit Banner — Explicit, Honest, No Fabricated Funding Nodes */}
      {aggregated?.mode === "deficit" && (
        <div
          role="alert"
          className="flex flex-wrap items-start gap-2.5 rounded-[12px] border border-expense/30 bg-danger-bg px-4 py-3 text-xs text-ink-primary"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-expense"
            strokeWidth={2}
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="font-semibold text-expense">
              {isEn
                ? `Chi vượt thu: Expenses exceed income by ${formatCashFlowMoney(aggregated.deficitDecimal, currency, lang)}`
                : `Chi vượt thu: Tổng chi tiêu cao hơn tổng thu nhập ${formatCashFlowMoney(aggregated.deficitDecimal, currency, lang)}`}
            </p>
            <p className="text-ink-secondary">
              {isEn
                ? "Because expenses exceed income in this period, income and expense flows are shown as two independent synchronized diagrams rather than implying income covered all spending."
                : "Do chi tiêu vượt thu nhập trong kỳ này, nhánh thu nhập và nhánh chi tiêu được tách độc lập để tránh hiểu nhầm rằng thu nhập đủ trang trải toàn bộ chi tiêu."}
            </p>
          </div>
        </div>
      )}

      {/* Multi-currency / FX Caveat Banner */}
      {aggregated?.otherCurrencyCount > 0 && !aggregated.isConvertedMode && (
        <div className="flex items-start gap-2 rounded-[10px] border border-border-soft bg-surface-2 px-3.5 py-2.5 text-xs text-ink-secondary">
          <Info className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
          <span>
            {isEn
              ? `Showing native ${currency} transactions only (${aggregated.otherCurrencyCount} transaction(s) in other currencies are excluded to avoid mixing currencies). Switch currency in the header to inspect them.`
              : `Đang hiển thị thuần giao dịch ${currency} (${aggregated.otherCurrencyCount} giao dịch ở ngoại tệ khác không được cộng gộp). Đổi tiền tệ ở thanh trên để xem riêng hoặc chọn chế độ quy đổi.`}
          </span>
        </div>
      )}

      {aggregated?.isConvertedMode && aggregated.usedLatestFxConversion && (
        <div className="flex items-start gap-2 rounded-[10px] border border-warning/30 bg-warning-bg px-3.5 py-2.5 text-xs text-ink-secondary">
          <Info className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
          <span>
            {isEn
              ? `Foreign-currency transactions are converted to ${currency} using the latest VCB transfer-buy rate (not historical per-transaction rates).`
              : `Các giao dịch ngoại tệ được quy đổi về ${currency} theo tỷ giá VCB mới nhất (không phải tỷ giá lịch sử tại ngày giao dịch).`}
            {aggregated.excludedForeignCount > 0 &&
              (isEn
                ? ` ${aggregated.excludedForeignCount} transaction(s) in ${aggregated.missingRateCurrencies.join(", ")} were excluded because no FX rate is available.`
                : ` ${aggregated.excludedForeignCount} giao dịch (${aggregated.missingRateCurrencies.join(", ")}) chưa có tỷ giá nên không được cộng gộp.`)}
          </span>
        </div>
      )}

      {/* Selected Node Summary Banner */}
      {selectedNode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-brand-border bg-brand-soft/60 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: selectedNode.color }}
              aria-hidden="true"
            />
            <span className="font-semibold text-ink-primary">
              {isEn ? "Selected branch:" : "Nhánh đang chọn:"} {selectedNode.label}
            </span>
            <span className="font-semibold text-brand-700 tabular-nums">
              {formatCashFlowMoney(selectedNode.decimal, currency, lang)} (
              {formatSharePercent(selectedNode.shareOfParent)})
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onSelectNode?.(null)}
            className="h-7 px-2 text-xs"
          >
            <X className="size-3.5" aria-hidden="true" />
            <span>{isEn ? "Clear selection" : "Bỏ chọn"}</span>
          </Button>
        </div>
      )}

      {/* Sankey Canvas */}
      {graph.layoutType === "empty" ? (
        <ChartEmptyState
          title={
            isEn
              ? "No cash flow data in this period"
              : "Chưa có dữ liệu dòng tiền trong kỳ này"
          }
          description={
            isEn
              ? "Add income or expense transactions, expand the date range, or switch currency."
              : "Hãy thêm giao dịch thu/chi, mở rộng khoảng thời gian hoặc kiểm tra bộ lọc tiền tệ."
          }
        />
      ) : graph.layoutType === "split_deficit" ? (
        <div className="space-y-5">
          {/* Independent Income Branch */}
          <div className="rounded-[12px] border border-border-soft bg-surface-2/40 p-3">
            <div className="mb-2 flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold tracking-wide text-income uppercase">
                {isEn ? "Income Sources" : "Nhánh thu nhập"}
              </h3>
              <span className="text-xs font-bold text-income tabular-nums">
                +{formatCashFlowMoney(aggregated.totalIncomeDecimal, currency, lang)}
              </span>
            </div>
            <SankeyChart
              nodes={graph.primaryGraph.nodes}
              links={graph.primaryGraph.links}
              columnCount={graph.primaryGraph.columnCount}
              currency={currency}
              lang={lang}
              selectedNodeId={selectedNode?.id ?? null}
              onSelectNode={handleNodeClick}
              onHoverItem={setHover}
              ariaLabel={isEn ? "Income cash flow diagram" : "Sơ đồ nhánh thu nhập"}
              minHeight={220}
            />
          </div>

          {/* Independent Expense Branch */}
          <div className="rounded-[12px] border border-border-soft bg-surface-2/40 p-3">
            <div className="mb-2 flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold tracking-wide text-expense uppercase">
                {isEn ? "Expense Allocation" : "Nhánh phân bổ chi tiêu"}
              </h3>
              <span className="text-xs font-bold text-expense tabular-nums">
                −{formatCashFlowMoney(aggregated.totalExpenseDecimal, currency, lang)}
              </span>
            </div>
            <SankeyChart
              nodes={graph.secondaryGraph.nodes}
              links={graph.secondaryGraph.links}
              columnCount={graph.secondaryGraph.columnCount}
              currency={currency}
              lang={lang}
              selectedNodeId={selectedNode?.id ?? null}
              onSelectNode={handleNodeClick}
              onHoverItem={setHover}
              ariaLabel={isEn ? "Expense cash flow diagram" : "Sơ đồ nhánh chi tiêu"}
              minHeight={340}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {aggregated?.mode === "expense_only" && (
            <p className="text-xs text-ink-muted">
              {isEn
                ? "No income recorded in this period — displaying expense allocation only."
                : "Chưa có giao dịch thu nhập trong kỳ — chỉ hiển thị nhánh phân bổ chi tiêu."}
            </p>
          )}
          <div className="rounded-[12px] border border-border-soft bg-surface-2/30 p-2 sm:p-3">
            <SankeyChart
              nodes={graph.primaryGraph.nodes}
              links={graph.primaryGraph.links}
              columnCount={graph.primaryGraph.columnCount}
              currency={currency}
              lang={lang}
              selectedNodeId={selectedNode?.id ?? null}
              onSelectNode={handleNodeClick}
              onHoverItem={setHover}
              ariaLabel={isEn ? "Cash flow Sankey diagram" : "Sơ đồ dòng tiền FINP"}
              minHeight={540}
            />
          </div>
        </div>
      )}

      {/* Mobile horizontal scroll hint */}
      {graph.layoutType !== "empty" && (
        <div className="flex items-center gap-1.5 text-[11px] text-ink-muted sm:hidden">
          <MoveHorizontal className="size-3.5 shrink-0" aria-hidden="true" />
          <span>
            {isEn
              ? "Swipe horizontally to inspect all flow columns. Tap a bar to filter."
              : "Vuốt ngang để xem đầy đủ các cột dòng tiền. Chạm vào một nhánh để lọc giao dịch."}
          </span>
        </div>
      )}

      {/* Legend + Goal contribution note + Mandatory Data Quality Disclaimer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-3 text-[11px] text-ink-muted">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-brand" aria-hidden="true" />
            <span>{isEn ? "Income" : "Thu nhập"}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-income" aria-hidden="true" />
            <span>{isEn ? "Surplus" : "Thặng dư"}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-expense" aria-hidden="true" />
            <span>{isEn ? "Expenses" : "Chi tiêu"}</span>
          </span>
          {aggregated?.goalContributionCount > 0 && (
            <span className="inline-flex items-center gap-1 text-ink-secondary tabular-nums">
              <Sparkles className="size-3 text-brand" aria-hidden="true" />
              <span>
                {isEn
                  ? `Includes ${formatCashFlowMoney(aggregated.goalContributionDecimal, currency, lang)} contributed to savings goals (${aggregated.goalContributionCount} tx).`
                  : `Gồm ${formatCashFlowMoney(aggregated.goalContributionDecimal, currency, lang)} góp mục tiêu tiết kiệm (${aggregated.goalContributionCount} giao dịch).`}
              </span>
            </span>
          )}
        </div>

        <p className="text-[11px] text-ink-muted">
          {isEn
            ? "Aggregated by period; does not trace individual funds between specific wallets or transactions."
            : "Dữ liệu được tổng hợp theo kỳ, không thể hiện truy vết tiền giữa từng ví/giao dịch."}
        </p>
      </div>

      {/* Floating Viewport-Clamped Tooltip */}
      <SankeyTooltip hover={hover} currency={currency} lang={lang} />
    </Card>
  );
}
