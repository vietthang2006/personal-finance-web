import { useState } from "react";
import { Check, Edit3, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Drawer,
  FormError,
  MoneyInput,
  SegmentedControl,
  Spinner,
} from "@/shared/components";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  useHoldingDetail,
  useHoldingHistory,
  useUpdateHolding,
} from "../hooks";
import { ValueVsCostLineChart } from "./PortfolioCharts";

const ASSET_LABELS = {
  term_deposit: { vi: "Sổ tiết kiệm", en: "Term deposit" },
  gold: { vi: "Vàng", en: "Gold" },
  stock: { vi: "Cổ phiếu", en: "Stock" },
  fund: { vi: "Quỹ / ETF", en: "Fund / ETF" },
};

const RANGE_PARAMS = {
  "7d": { days: 7 },
  "30d": { days: 30 },
  "90d": { days: 90 },
  "365d": { days: 365 },
};

export default function HoldingDetailDrawer({
  holdingId,
  onClose,
  onTrade,
  onDelete,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [rangeKey, setRangeKey] = useState("90d");
  const [sincePurchase, setSincePurchase] = useState(false);
  const [editingPrice, setEditingPrice] = useState(false);
  const [newPrice, setNewPrice] = useState("");
  const [priceError, setPriceError] = useState("");
  const [priceSaved, setPriceSaved] = useState(false);

  const detailQuery = useHoldingDetail(holdingId, Boolean(holdingId));
  const historyQuery = useHoldingHistory(
    holdingId,
    { ...(RANGE_PARAMS[rangeKey] ?? { days: 90 }), sincePurchase },
    Boolean(holdingId),
  );
  const updateMutation = useUpdateHolding();

  const holding = detailQuery.data;
  const currency = holding?.currency_code || "VND";
  const pnl = Number(holding?.unrealized_pnl ?? 0);
  const typeMeta = holding ? ASSET_LABELS[holding.asset_type] : null;
  const isTermDeposit = holding?.asset_type === "term_deposit";
  const purchaseDate = holding?.start_date || historyQuery.data?.purchase_date || null;

  function handleStartEditPrice() {
    setPriceError("");
    setPriceSaved(false);
    setNewPrice(String(holding?.current_unit_price ?? holding?.avg_cost ?? ""));
    setEditingPrice(true);
  }

  async function handleSavePrice(e) {
    e.preventDefault();
    setPriceError("");
    if (!holding) return;
    if (!newPrice || Number(newPrice) <= 0) {
      setPriceError(
        isEn
          ? "Please enter a valid price greater than 0."
          : "Vui lòng nhập đơn giá hợp lệ lớn hơn 0.",
      );
      return;
    }
    try {
      await updateMutation.mutateAsync({
        id: holding.id,
        data: { manual_price: String(newPrice) },
      });
      setEditingPrice(false);
      setPriceSaved(true);
    } catch (err) {
      setPriceError(
        err?.message ||
          (isEn ? "Could not update price." : "Không thể cập nhật giá hiện tại."),
      );
    }
  }

  return (
    <Drawer
      open={Boolean(holdingId)}
      onClose={onClose}
      title={holding?.name || (isEn ? "Asset details" : "Chi tiết tài sản")}
      subtitle={
        holding
          ? `${holding.symbol || holding.bank_name || (isEn ? "Custom asset" : "Tài sản tự tạo")} · ${holding.quantity} ${holding.unit}`
          : undefined
      }
      size="lg"
    >
      {detailQuery.isLoading || !holding ? (
        <Spinner label={isEn ? "Loading asset details…" : "Đang tải chi tiết tài sản…"} />
      ) : (
        <div className="space-y-5">
          {/* Header Badges & KPI Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral" size="sm">
                {typeMeta ? (isEn ? typeMeta.en : typeMeta.vi) : holding.asset_type}
              </Badge>
              {purchaseDate && (
                <Badge variant="neutral" size="sm">
                  {isEn ? "Purchased" : "Ngày mua"}: {formatDate(purchaseDate)}
                </Badge>
              )}
            </div>
            {isTermDeposit && holding.interest_rate && (
              <Badge variant="brand" size="sm">
                {holding.interest_rate}%/{isEn ? "yr" : "năm"}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-[14px] border border-border bg-surface-2 p-4 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-ink-muted">
                {isEn ? "Current value" : "Giá trị hiện tại"}
              </p>
              <p className="text-financial-value text-sm text-ink-primary">
                {formatMoney(holding.current_value, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted">
                {isEn ? "Cost basis" : "Giá vốn"}
              </p>
              <p className="text-financial-value text-sm text-ink-secondary">
                {formatMoney(holding.cost_basis, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted">
                {isEn ? "Unrealized P&L" : "Lãi/Lỗ tạm tính"}
              </p>
              <p
                className={[
                  "text-financial-value text-sm",
                  pnl >= 0 ? "text-income" : "text-expense",
                ].join(" ")}
              >
                {pnl >= 0 ? "+" : ""}
                {formatMoney(holding.unrealized_pnl, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted">
                {isEn ? "Return (%)" : "Hiệu suất (%)"}
              </p>
              <p
                className={[
                  "text-financial-value text-sm",
                  pnl >= 0 ? "text-income" : "text-expense",
                ].join(" ")}
              >
                {pnl >= 0 ? "+" : ""}
                {Number(holding.unrealized_pnl_pct ?? 0).toFixed(2)}%
              </p>
            </div>
          </div>

          {/* 1. Asset History Line Chart */}
          <div className="space-y-3 rounded-[14px] border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink-primary">
                {isEn ? "Performance history" : "Biểu đồ giá trị theo thời gian"}
              </h3>
              <SegmentedControl
                size="sm"
                ariaLabel={isEn ? "History period" : "Kỳ lịch sử"}
                value={rangeKey}
                onChange={setRangeKey}
                options={[
                  { value: "7d", label: isEn ? "7D" : "7N" },
                  { value: "30d", label: isEn ? "1M" : "1T" },
                  { value: "90d", label: isEn ? "3M" : "3T" },
                  { value: "365d", label: isEn ? "1Y" : "1N" },
                ]}
              />
            </div>

            {purchaseDate && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
                <input
                  type="checkbox"
                  checked={sincePurchase}
                  onChange={(e) => setSincePurchase(e.target.checked)}
                  className="size-3.5 accent-brand"
                />
                <span>
                  {isEn
                    ? `Only since purchase date (${formatDate(purchaseDate)})`
                    : `Chỉ từ ngày mua (${formatDate(purchaseDate)})`}
                </span>
              </label>
            )}

            {historyQuery.isLoading ? (
              <Spinner
                label={isEn ? "Loading history…" : "Đang tải lịch sử giá…"}
              />
            ) : (
              <ValueVsCostLineChart
                points={historyQuery.data?.points ?? []}
                currency={currency}
                isEn={isEn}
                height={200}
                valueKey="total_value"
                costKey="cost_basis"
                pnlKey="pnl"
              />
            )}
          </div>

          {/* 2. Quick Actions & Inline Price Update */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={() =>
                  onTrade?.(holding, isTermDeposit ? "settle" : "buy")
                }
              >
                {isTermDeposit
                  ? isEn ? "Settle deposit" : "Tất toán sổ"
                  : isEn ? "Buy / Sell" : "Mua thêm / Bán"}
              </Button>
              {!isTermDeposit && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleStartEditPrice}
                >
                  <Edit3 className="size-3.5" />
                  <span>{isEn ? "Update price" : "Sửa nhanh giá hiện tại"}</span>
                </Button>
              )}
              <Button
                size="sm"
                variant="danger-subtle"
                onClick={() => onDelete?.(holding)}
              >
                <Trash2 className="size-3.5" />
                <span>{isEn ? "Delete" : "Xóa"}</span>
              </Button>
            </div>

            {priceSaved && !editingPrice && (
              <p className="inline-flex items-center gap-1.5 text-xs text-income">
                <Check className="size-3.5" />
                <span>
                  {isEn
                    ? "Current unit price updated."
                    : "Đã cập nhật giá hiện tại."}
                </span>
              </p>
            )}

            {editingPrice && (
              <form
                onSubmit={handleSavePrice}
                className="space-y-2.5 rounded-[12px] border border-border bg-surface-2 p-3.5"
              >
                <FormError message={priceError} />
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[180px] flex-1">
                    <MoneyInput
                      label={
                        isEn
                          ? `Current unit price (${currency}/${holding.unit})`
                          : `Giá hiện tại (${currency}/${holding.unit})`
                      }
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      currency={currency}
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    loading={updateMutation.isPending}
                  >
                    {isEn ? "Save" : "Lưu giá"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setEditingPrice(false)}
                  >
                    {isEn ? "Cancel" : "Hủy"}
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* 3. Trade History */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink-primary">
              {isEn ? "Trade history" : "Lịch sử giao dịch"} (
              {holding.trades?.length ?? 0})
            </h3>
            {holding.trades && holding.trades.length > 0 ? (
              <div className="divide-y divide-border-soft rounded-[12px] border border-border">
                {holding.trades.map((t) => {
                  const isBuy = t.side === "buy" || t.side === "deposit";
                  return (
                    <div
                      key={t.id}
                      className="flex items-start justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={isBuy ? "brand" : "income"}
                            size="sm"
                          >
                            {t.side === "buy"
                              ? isEn ? "Buy" : "Mua"
                              : t.side === "sell"
                                ? isEn ? "Sell" : "Bán"
                                : t.side === "settle"
                                  ? isEn ? "Settle" : "Tất toán"
                                  : t.side}
                          </Badge>
                          <span className="font-technical text-[11px] text-ink-muted">
                            {formatDate(t.trade_date)}
                          </span>
                        </div>
                        {t.note && (
                          <p className="text-ink-secondary">{t.note}</p>
                        )}
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-semibold text-ink-primary">
                          {formatMoney(
                            t.total_amount ?? Number(t.quantity) * Number(t.unit_price),
                            currency,
                          )}
                        </p>
                        <p className="font-technical text-[10.5px] text-ink-muted">
                          {t.quantity} {holding.unit} ×{" "}
                          {formatMoney(t.unit_price, currency)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-[12px] border border-dashed border-border p-5 text-center text-xs text-ink-muted">
                {isEn
                  ? "No trades recorded yet."
                  : "Chưa có lệnh mua/bán nào được ghi nhận."}
              </p>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}
