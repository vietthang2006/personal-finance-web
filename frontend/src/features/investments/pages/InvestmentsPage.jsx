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
  StatTile,
} from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";
import HoldingFormModal from "../components/HoldingFormModal";
import MarketCatalogTab from "../components/MarketCatalogTab";
import StrategySimulatorTab from "../components/StrategySimulatorTab";
import TradeModal from "../components/TradeModal";
import {
  useDeleteHolding,
  useHoldings,
  usePortfolioSummary,
  useSyncMarketPrices,
} from "../hooks";

const ASSET_LABELS = {
  term_deposit: "Sổ tiết kiệm",
  gold: "Vàng",
  stock: "Cổ phiếu",
  fund: "Quỹ / ETF",
};

export default function InvestmentsPage() {
  const [tab, setTab] = useState("portfolio"); // portfolio | simulator | market
  const [createOpen, setCreateOpen] = useState(false);
  const [tradeTarget, setTradeTarget] = useState(null); // { holding, side }
  const [deleteTarget, setDeleteTarget] = useState(null);

  const summaryQuery = usePortfolioSummary();
  const holdingsQuery = useHoldings({ status: "active" });
  const syncMutation = useSyncMarketPrices();
  const deleteMutation = useDeleteHolding();

  const summary = summaryQuery.data;
  const currency = summary?.currency || "VND";
  const holdings = Array.isArray(holdingsQuery.data) ? holdingsQuery.data : [];

  const unrealizedNum = Number(summary?.total_unrealized_pnl ?? 0);

  return (
    <PageContainer>
      <PageHeader
        title="Tài sản & Đầu tư"
        subtitle="Theo dõi Sổ tiết kiệm, Vàng (SJC/9999), Cổ phiếu/ETF Việt Nam, giá thị trường và mô phỏng dự phóng Net Worth."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={syncMutation.isPending}
              onClick={() => syncMutation.mutate({ force: false })}
            >
              <RefreshCw className="size-3.5" />
              <span>Cập nhật giá</span>
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" strokeWidth={2.1} />
              <span>Thêm tài sản</span>
            </Button>
          </div>
        }
      />

      {/* Portfolio Summary KPIs */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Tổng giá trị hiện tại"
          value={formatMoney(summary?.total_current_value ?? "0", currency)}
          sub={`${summary?.active_holding_count ?? 0} tài sản đang nắm giữ`}
        />
        <StatTile
          label="Tổng giá vốn"
          value={formatMoney(summary?.total_cost_basis ?? "0", currency)}
          sub="Bao gồm phí giao dịch (WAC)"
        />
        <StatTile
          label="Lãi / Lỗ tạm tính"
          value={`${unrealizedNum >= 0 ? "+" : ""}${formatMoney(summary?.total_unrealized_pnl ?? "0", currency)}`}
          valueClassName={unrealizedNum >= 0 ? "text-income" : "text-expense"}
          sub={`${Number(summary?.total_unrealized_pnl_pct ?? 0).toFixed(2)}% so với giá vốn`}
        />
        <StatTile
          label="Lãi đã chốt / Tất toán"
          value={formatMoney(summary?.total_realized_pnl ?? "0", currency)}
          valueClassName={
            Number(summary?.total_realized_pnl ?? 0) >= 0 ? "text-income" : "text-expense"
          }
          sub="Đã ghi nhận vào sổ cái"
        />
      </div>

      {/* Main Module Tabs */}
      <SegmentedControl
        size="sm"
        ariaLabel="Phân hệ đầu tư"
        value={tab}
        onChange={setTab}
        options={[
          { value: "portfolio", label: "Danh mục đang giữ", count: holdings.length },
          { value: "simulator", label: "Mô phỏng & Dự phóng Net Worth" },
          { value: "market", label: "Bảng giá thị trường VN" },
        ]}
      />

      {tab === "simulator" ? (
        <StrategySimulatorTab />
      ) : tab === "market" ? (
        <MarketCatalogTab />
      ) : holdingsQuery.isLoading ? (
        <Spinner label="Đang tải danh mục đầu tư…" />
      ) : holdingsQuery.isError ? (
        <ErrorState
          message={holdingsQuery.error?.message || "Không thể tải danh mục đầu tư."}
          onRetry={() => holdingsQuery.refetch()}
        />
      ) : holdings.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="size-6" />}
          title="Chưa có tài sản đầu tư nào"
          description="Thêm Sổ tiết kiệm, Vàng, Cổ phiếu/ETF VN hoặc chuyển sang tab Mô phỏng để dự phóng tài sản ròng trước khi đầu tư."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" />
                <span>Thêm tài sản đầu tiên</span>
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setTab("simulator")}>
                <span>Thử mô phỏng chiến lược</span>
              </Button>
            </div>
          }
        />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-soft bg-surface-2 text-[11px] text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Tài sản</th>
                  <th className="px-4 py-3">Loại</th>
                  <th className="px-4 py-3 text-right">Số lượng</th>
                  <th className="px-4 py-3 text-right">Giá vốn</th>
                  <th className="px-4 py-3 text-right">Giá trị hiện tại</th>
                  <th className="px-4 py-3 text-right">Lãi / Lỗ</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft tabular-nums">
                {holdings.map((h) => {
                  const pnl = Number(h.unrealized_pnl ?? 0);
                  return (
                    <tr key={h.id} className="hover:bg-surface-2/60">
                      <td className="px-4 py-3">
                        <p className="text-[13px] font-semibold text-ink-primary">
                          {h.name}
                        </p>
                        <p className="font-technical text-[11px] text-ink-muted">
                          {h.symbol || h.bank_name || "Tài sản cá nhân"}
                          {h.asset_type === "term_deposit" && h.interest_rate
                            ? ` · ${h.interest_rate}%/năm`
                            : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral" size="sm">
                          {ASSET_LABELS[h.asset_type] ?? h.asset_type}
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
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              setTradeTarget({
                                holding: h,
                                side: h.asset_type === "term_deposit" ? "settle" : "buy",
                              })
                            }
                          >
                            {h.asset_type === "term_deposit" ? "Tất toán" : "Mua / Bán"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label="Xóa tài sản"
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

      {createOpen && <HoldingFormModal onClose={() => setCreateOpen(false)} />}
      {tradeTarget && (
        <TradeModal
          holding={tradeTarget.holding}
          initialSide={tradeTarget.side}
          onClose={() => setTradeTarget(null)}
        />
      )}
      {deleteTarget && (
        <ConfirmDialog
          onClose={() => setDeleteTarget(null)}
          onConfirm={async () => {
            await deleteMutation.mutateAsync(deleteTarget.id);
            setDeleteTarget(null);
          }}
          loading={deleteMutation.isPending}
          title={`Xóa "${deleteTarget.name}"?`}
          description="Tài sản này sẽ bị xóa khỏi danh mục đầu tư. Thao tác không tự hoàn tiền vào ví."
          cancelLabel="Hủy"
          confirmLabel="Xóa tài sản"
          danger
        />
      )}
    </PageContainer>
  );
}
