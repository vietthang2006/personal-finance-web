import { useState } from "react";
import { Briefcase, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageContainer,
  PageHeader,
  SegmentedControl,
  Spinner,
} from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";
import { useI18n } from "@/shared/i18n/i18nContext";
import HoldingDetailDrawer from "../components/HoldingDetailDrawer";
import HoldingFormModal from "../components/HoldingFormModal";
import MarketCatalogTab from "../components/MarketCatalogTab";
import {
  AllocationDonutCard,
  TopMoversCard,
  ValueVsCostLineChart,
} from "../components/PortfolioCharts";
import StrategySimulatorTab from "../components/StrategySimulatorTab";
import TradeModal from "../components/TradeModal";
import {
  useDeleteHolding,
  useHoldings,
  usePortfolioHistory,
  usePortfolioSummary,
  useSyncMarketPrices,
} from "../hooks";

const ASSET_LABELS = {
  term_deposit: { vi: "Sổ tiết kiệm", en: "Term deposit" },
  gold: { vi: "Vàng", en: "Gold" },
  stock: { vi: "Cổ phiếu", en: "Stock" },
  fund: { vi: "Quỹ / ETF", en: "Fund / ETF" },
};

const PORTFOLIO_RANGES = {
  "7d": { days: 7 },
  "30d": { days: 30 },
  "90d": { days: 90 },
  "6m": { months: 6 },
  "1y": { months: 12 },
};

export default function InvestmentsPage() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [tab, setTab] = useState("portfolio"); // portfolio | simulator | market
  const [historyRange, setHistoryRange] = useState("90d");
  const [createOpen, setCreateOpen] = useState(false);
  const [prefillCatalogItem, setPrefillCatalogItem] = useState(null);
  const [pendingSimSymbol, setPendingSimSymbol] = useState(null);
  const [detailHoldingId, setDetailHoldingId] = useState(null);
  const [tradeTarget, setTradeTarget] = useState(null); // { holding, side }
  const [deleteTarget, setDeleteTarget] = useState(null);

  const summaryQuery = usePortfolioSummary();
  const historyQuery = usePortfolioHistory(
    PORTFOLIO_RANGES[historyRange] ?? { days: 90 },
  );
  const holdingsQuery = useHoldings({ status: "active" });
  const syncMutation = useSyncMarketPrices();
  const deleteMutation = useDeleteHolding();

  const summary = summaryQuery.data;
  const currency = summary?.currency || "VND";
  const holdings = Array.isArray(holdingsQuery.data) ? holdingsQuery.data : [];

  const unrealizedNum = Number(summary?.total_unrealized_pnl ?? 0);
  const realizedNum = Number(summary?.total_realized_pnl ?? 0);

  function handleAddToSimulator(item) {
    setPendingSimSymbol(item.symbol);
    setTab("simulator");
  }

  function handleAddToPortfolio(item) {
    setPrefillCatalogItem(item);
    setCreateOpen(true);
  }

  return (
    <PageContainer>
      <PageHeader
        title={isEn ? "Investments & Assets" : "Tài sản & Đầu tư"}
        subtitle={
          isEn
            ? "Track term deposits, gold (SJC/9999), Vietnam stocks/ETFs, market prices, and Net Worth projections."
            : "Theo dõi Sổ tiết kiệm, Vàng (SJC/9999), Cổ phiếu/ETF Việt Nam, giá thị trường và mô phỏng dự phóng Net Worth."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={syncMutation.isPending}
              onClick={() => syncMutation.mutate({ force: false })}
            >
              <RefreshCw className="size-3.5" />
              <span>{isEn ? "Sync prices" : "Cập nhật giá"}</span>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setPrefillCatalogItem(null);
                setCreateOpen(true);
              }}
            >
              <Plus className="size-4" strokeWidth={2.1} />
              <span>{isEn ? "Add asset" : "Thêm tài sản"}</span>
            </Button>
          </div>
        }
      />

      {/* Main Module Tabs */}
      <SegmentedControl
        size="sm"
        ariaLabel={isEn ? "Investments sections" : "Phân hệ đầu tư"}
        value={tab}
        onChange={setTab}
        options={[
          {
            value: "portfolio",
            label: isEn ? "Active holdings" : "Danh mục đang giữ",
            count: holdings.length,
          },
          {
            value: "simulator",
            label: isEn ? "Simulator & Projection" : "Mô phỏng & Dự phóng",
          },
          {
            value: "market",
            label: isEn ? "VN Market Prices" : "Bảng giá thị trường VN",
          },
        ]}
      />

      {tab === "simulator" ? (
        <StrategySimulatorTab
          key={pendingSimSymbol || "default"}
          pendingSymbol={pendingSimSymbol}
        />
      ) : tab === "market" ? (
        <MarketCatalogTab
          onAddToSimulator={handleAddToSimulator}
          onAddToPortfolio={handleAddToPortfolio}
        />
      ) : (
        <div className="space-y-5">
          {/* Row 1: 2 Columns (1 : 1.4) — Hero Card & Portfolio History Line Chart */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.4fr]">
            <Card padding="lg" className="flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-muted">
                    {isEn ? "Total Portfolio Value" : "Tổng giá trị danh mục"}
                  </span>
                  <Badge variant="brand" size="sm">
                    {summary?.active_holding_count ?? holdings.length}{" "}
                    {isEn ? "assets" : "tài sản"}
                  </Badge>
                </div>
                <p className="text-3xl font-semibold tracking-tight text-ink-primary tabular-nums sm:text-[34px]">
                  {formatMoney(summary?.total_current_value ?? "0", currency)}
                </p>
                <p className="text-xs text-ink-muted">
                  {isEn ? "Cost basis: " : "Tổng giá vốn: "}
                  <span className="font-semibold text-ink-secondary tabular-nums">
                    {formatMoney(summary?.total_cost_basis ?? "0", currency)}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-border-soft pt-4">
                <div className="space-y-0.5">
                  <p className="text-[11px] text-ink-muted">
                    {isEn ? "Unrealized P&L" : "Lãi/Lỗ tạm tính"}
                  </p>
                  <p
                    className={[
                      "text-base font-semibold tabular-nums",
                      unrealizedNum >= 0 ? "text-income" : "text-expense",
                    ].join(" ")}
                  >
                    {unrealizedNum > 0 ? "+" : ""}
                    {formatMoney(summary?.total_unrealized_pnl ?? "0", currency)}
                  </p>
                  <p
                    className={[
                      "text-[11px] font-medium tabular-nums",
                      unrealizedNum >= 0 ? "text-income" : "text-expense",
                    ].join(" ")}
                  >
                    ({unrealizedNum > 0 ? "+" : ""}
                    {Number(summary?.total_unrealized_pnl_pct ?? 0).toFixed(2)}%)
                  </p>
                </div>

                <div className="space-y-0.5 border-l border-border-soft pl-3">
                  <p className="text-[11px] text-ink-muted">
                    {isEn ? "Realized P&L" : "Lãi đã chốt"}
                  </p>
                  <p
                    className={[
                      "text-base font-semibold tabular-nums",
                      realizedNum >= 0 ? "text-income" : "text-expense",
                    ].join(" ")}
                  >
                    {realizedNum > 0 ? "+" : ""}
                    {formatMoney(summary?.total_realized_pnl ?? "0", currency)}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {isEn ? "Settled to ledger" : "Đã hạch toán sổ cái"}
                  </p>
                </div>
              </div>
            </Card>

            <Card padding="md" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-card-title text-ink-primary">
                    {isEn ? "Portfolio Growth" : "Biểu đồ tăng trưởng danh mục"}
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    {isEn
                      ? "Current value vs. invested cost basis"
                      : "So sánh tổng giá trị thị trường và tổng giá vốn"}
                  </p>
                </div>
                <SegmentedControl
                  size="sm"
                  ariaLabel={isEn ? "Chart period" : "Kỳ biểu đồ"}
                  value={historyRange}
                  onChange={setHistoryRange}
                  options={[
                    { value: "7d", label: isEn ? "7D" : "7N" },
                    { value: "30d", label: isEn ? "1M" : "1T" },
                    { value: "90d", label: isEn ? "3M" : "3T" },
                    { value: "6m", label: isEn ? "6M" : "6T" },
                    { value: "1y", label: isEn ? "1Y" : "1N" },
                  ]}
                />
              </div>

              {historyQuery.isLoading ? (
                <div className="flex h-44 items-center justify-center">
                  <Spinner
                    label={isEn ? "Loading chart…" : "Đang tải biểu đồ…"}
                  />
                </div>
              ) : (
                <ValueVsCostLineChart
                  points={historyQuery.data?.points ?? []}
                  currency={historyQuery.data?.currency || currency}
                  isEn={isEn}
                  height={210}
                />
              )}
            </Card>
          </div>

          {/* Row 2: 2 Columns (1 : 1) — Allocation Donut & Top Movers */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <AllocationDonutCard
              allocation={summary?.allocation}
              currency={currency}
              isEn={isEn}
            />
            <TopMoversCard
              movers={summary?.top_movers}
              currency={currency}
              isEn={isEn}
              onSelectHolding={(id) => setDetailHoldingId(id)}
            />
          </div>

          {/* Row 3: Interactive Holdings Table */}
          {holdingsQuery.isLoading ? (
            <Spinner
              label={
                isEn ? "Loading portfolio…" : "Đang tải danh mục đầu tư…"
              }
            />
          ) : holdingsQuery.isError ? (
            <ErrorState
              message={
                holdingsQuery.error?.message ||
                (isEn
                  ? "Could not load investment portfolio."
                  : "Không thể tải danh mục đầu tư.")
              }
              onRetry={() => holdingsQuery.refetch()}
            />
          ) : holdings.length === 0 ? (
            <EmptyState
              icon={<Briefcase className="size-6" />}
              title={isEn ? "No holdings yet" : "Chưa có tài sản đầu tư nào"}
              description={
                isEn
                  ? "Add term deposits, gold, stocks/ETFs, or try the Strategy Simulator to project your Net Worth."
                  : "Thêm Sổ tiết kiệm, Vàng, Cổ phiếu/ETF VN hoặc chuyển sang tab Mô phỏng để dự phóng tài sản ròng trước khi đầu tư."
              }
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      setPrefillCatalogItem(null);
                      setCreateOpen(true);
                    }}
                  >
                    <Plus className="size-4" />
                    <span>
                      {isEn ? "Add first asset" : "Thêm tài sản đầu tiên"}
                    </span>
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setTab("simulator")}
                  >
                    <span>
                      {isEn
                        ? "Try strategy simulator"
                        : "Thử mô phỏng chiến lược"}
                    </span>
                  </Button>
                </div>
              }
            />
          ) : (
            <Card padding="none">
              <div className="flex items-center justify-between border-b border-border-soft px-4 py-3">
                <h2 className="text-sm font-semibold text-ink-primary">
                  {isEn ? "Active Holdings" : "Danh sách tài sản đang nắm giữ"}
                </h2>
                <span className="text-[11px] text-ink-muted">
                  {isEn
                    ? "Click any row to view price chart & trade history"
                    : "Bấm vào từng dòng để xem biểu đồ đường & lịch sử lệnh"}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-soft bg-surface-2 text-[11px] text-ink-muted">
                    <tr>
                      <th className="px-4 py-3">{isEn ? "Asset" : "Tài sản"}</th>
                      <th className="px-4 py-3">{isEn ? "Type" : "Loại"}</th>
                      <th className="px-4 py-3 text-right">
                        {isEn ? "Quantity" : "Số lượng"}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {isEn ? "Cost basis" : "Giá vốn"}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {isEn ? "Current value" : "Giá trị hiện tại"}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {isEn ? "P&L" : "Lãi / Lỗ"}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {isEn ? "Actions" : "Thao tác"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-soft tabular-nums">
                    {holdings.map((h) => {
                      const pnl = Number(h.unrealized_pnl ?? 0);
                      const typeMeta = ASSET_LABELS[h.asset_type];
                      return (
                        <tr
                          key={h.id}
                          onClick={() => setDetailHoldingId(h.id)}
                          className="cursor-pointer transition-colors hover:bg-surface-2/70"
                        >
                          <td className="px-4 py-3">
                            <p className="text-[13px] font-semibold text-ink-primary">
                              {h.name}
                            </p>
                            <p className="font-technical text-[11px] text-ink-muted">
                              {h.symbol ||
                                h.bank_name ||
                                (isEn ? "Personal asset" : "Tài sản cá nhân")}
                              {h.asset_type === "term_deposit" && h.interest_rate
                                ? ` · ${h.interest_rate}%/${isEn ? "yr" : "năm"}`
                                : ""}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="neutral" size="sm">
                              {typeMeta
                                ? isEn
                                  ? typeMeta.en
                                  : typeMeta.vi
                                : h.asset_type}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right font-technical text-ink-primary">
                            {h.quantity} {h.unit}
                          </td>
                          <td className="px-4 py-3 text-right text-ink-secondary">
                            {formatMoney(h.cost_basis, h.currency_code)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-ink-primary">
                            {formatMoney(h.current_value, h.currency_code)}
                          </td>
                          <td
                            className={[
                              "px-4 py-3 text-right font-semibold",
                              pnl >= 0 ? "text-income" : "text-expense",
                            ].join(" ")}
                          >
                            {pnl >= 0 ? "+" : ""}
                            {formatMoney(h.unrealized_pnl, h.currency_code)}
                            <span className="block text-[10.5px] font-normal">
                              ({pnl >= 0 ? "+" : ""}
                              {Number(h.unrealized_pnl_pct ?? 0).toFixed(1)}%)
                            </span>
                          </td>
                          <td
                            className="px-4 py-3 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  setTradeTarget({
                                    holding: h,
                                    side:
                                      h.asset_type === "term_deposit"
                                        ? "settle"
                                        : "buy",
                                  })
                                }
                              >
                                {h.asset_type === "term_deposit"
                                  ? isEn
                                    ? "Settle"
                                    : "Tất toán"
                                  : isEn
                                    ? "Buy / Sell"
                                    : "Mua / Bán"}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={
                                  isEn ? "Delete asset" : "Xóa tài sản"
                                }
                                onClick={() => setDeleteTarget(h)}
                              >
                                <Trash2 className="size-3.5 text-ink-muted hover:text-danger" />
                              </Button>
                            </div>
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
      )}

      {createOpen && (
        <HoldingFormModal
          initialCatalogItem={prefillCatalogItem}
          onClose={() => {
            setCreateOpen(false);
            setPrefillCatalogItem(null);
          }}
        />
      )}
      {tradeTarget && (
        <TradeModal
          holding={tradeTarget.holding}
          initialSide={tradeTarget.side}
          onClose={() => setTradeTarget(null)}
        />
      )}
      <HoldingDetailDrawer
        holdingId={detailHoldingId}
        onClose={() => setDetailHoldingId(null)}
        onTrade={(holding, side) => setTradeTarget({ holding, side })}
        onDelete={(holding) => setDeleteTarget(holding)}
      />
      {deleteTarget && (
        <ConfirmDialog
          onClose={() => setDeleteTarget(null)}
          onConfirm={async () => {
            await deleteMutation.mutateAsync(deleteTarget.id);
            if (detailHoldingId === deleteTarget.id) setDetailHoldingId(null);
            setDeleteTarget(null);
          }}
          loading={deleteMutation.isPending}
          title={
            isEn
              ? `Delete "${deleteTarget.name}"?`
              : `Xóa "${deleteTarget.name}"?`
          }
          description={
            isEn
              ? "This asset will be removed from your portfolio without refunding any wallet."
              : "Tài sản này sẽ bị xóa khỏi danh mục đầu tư. Thao tác không tự hoàn tiền vào ví."
          }
          cancelLabel={isEn ? "Cancel" : "Hủy"}
          confirmLabel={isEn ? "Delete asset" : "Xóa tài sản"}
          danger
        />
      )}
    </PageContainer>
  );
}
