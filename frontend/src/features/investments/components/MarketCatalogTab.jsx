import { useState } from "react";
import { FlaskConical, Plus, RefreshCw, TrendingUp } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Modal,
  SegmentedControl,
  Spinner,
} from "@/shared/components";
import { formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  useMarketCatalog,
  useMarketHistory,
  useSyncMarketPrices,
} from "../hooks";
import { ValueVsCostLineChart } from "./PortfolioCharts";

const CLASS_LABEL = {
  gold: { vi: "Vàng", en: "Gold" },
  stock: { vi: "Cổ phiếu", en: "Stock" },
  fund: { vi: "Quỹ / ETF", en: "Fund / ETF" },
  bank_rate: { vi: "Lãi suất NH", en: "Bank rate" },
};

const MARKET_RANGES = {
  "7d": { days: 7 },
  "30d": { days: 30 },
  "90d": { days: 90 },
  "365d": { days: 365 },
  "24m": { months: 24 },
};

export default function MarketCatalogTab({
  onAddToSimulator,
  onAddToPortfolio,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [filter, setFilter] = useState("all");
  const [selectedItem, setSelectedItem] = useState(null);
  const [historyRange, setHistoryRange] = useState("90d");
  const [syncMsg, setSyncMsg] = useState("");

  const { data: catalog = [], isLoading } = useMarketCatalog(
    filter === "all" ? undefined : filter,
  );
  const historyQuery = useMarketHistory(
    selectedItem?.symbol,
    Boolean(selectedItem?.symbol),
    MARKET_RANGES[historyRange] ?? { days: 90 },
  );
  const syncMutation = useSyncMarketPrices();

  async function handleSync() {
    setSyncMsg("");
    try {
      const res = await syncMutation.mutateAsync({ force: false });
      setSyncMsg(
        res?.message ||
          (isEn
            ? `Synced ${res?.updated_count ?? 0} market symbols.`
            : `Đã đồng bộ ${res?.updated_count ?? 0} mã thị trường.`),
      );
    } catch (err) {
      setSyncMsg(
        err?.message ||
          (isEn
            ? "Could not sync market prices right now."
            : "Không thể đồng bộ giá thị trường lúc này."),
      );
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          size="sm"
          ariaLabel={
            isEn
              ? "Filter market asset class"
              : "Lọc nhóm tài sản thị trường"
          }
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: isEn ? "All (26)" : "Tất cả (26 mã)" },
            { value: "gold", label: isEn ? "Gold" : "Vàng" },
            { value: "stock", label: isEn ? "Stocks" : "Cổ phiếu" },
            { value: "fund", label: isEn ? "Funds / ETF" : "Quỹ / ETF" },
            { value: "bank_rate", label: isEn ? "Bank rates" : "Lãi suất NH" },
          ]}
        />

        <Button
          size="sm"
          variant="secondary"
          loading={syncMutation.isPending}
          onClick={handleSync}
        >
          <RefreshCw className="size-3.5" />
          <span>{isEn ? "Sync VN prices" : "Đồng bộ giá VN"}</span>
        </Button>
      </div>

      {syncMsg && (
        <div className="rounded-[10px] border border-brand-border bg-brand-soft/60 px-3.5 py-2 text-xs text-brand-700">
          {syncMsg}
        </div>
      )}

      {isLoading ? (
        <Spinner
          label={
            isEn
              ? "Loading Vietnam market catalog…"
              : "Đang tải bảng giá tham chiếu thị trường VN…"
          }
        />
      ) : (
        <Card padding="none">
          <div className="flex items-center justify-between border-b border-border-soft px-4 py-2.5 text-[11px] text-ink-muted">
            <span>
              {isEn
                ? "Click any row (including bank rates) to view the 24-month history chart."
                : "Bấm vào bất kỳ dòng nào (kể cả Lãi suất NH) để xem đồ thị đường 24 tháng."}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-soft bg-surface-2 text-[11px] text-ink-muted">
                <tr>
                  <th className="px-4 py-2.5">{isEn ? "Symbol" : "Mã"}</th>
                  <th className="px-4 py-2.5">{isEn ? "Name" : "Tên tài sản"}</th>
                  <th className="px-4 py-2.5">{isEn ? "Class" : "Nhóm"}</th>
                  <th className="px-4 py-2.5 text-right">
                    {isEn ? "Buy / Rate" : "Giá mua / Lãi suất"}
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    {isEn ? "Sell price" : "Giá bán"}
                  </th>
                  <th className="hidden px-4 py-2.5 text-right lg:table-cell">
                    {isEn ? "Updated" : "Cập nhật"}
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    {isEn ? "Quick actions" : "Thao tác nhanh"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft tabular-nums">
                {catalog.map((item) => {
                  const classMeta = CLASS_LABEL[item.asset_class];
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      className="cursor-pointer transition-colors hover:bg-surface-2/70"
                    >
                      <td className="px-4 py-2.5 font-technical font-semibold text-ink-primary">
                        {item.symbol}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-ink-primary">
                        {item.name}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="neutral" size="sm">
                          {classMeta
                            ? isEn
                              ? classMeta.en
                              : classMeta.vi
                            : item.asset_class}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-ink-primary">
                        {item.asset_class === "bank_rate"
                          ? `${item.annual_rate ?? 0}%/${isEn ? "yr" : "năm"}`
                          : item.buy_price
                            ? (
                                <>
                                  {formatMoney(item.buy_price, item.currency_code)}
                                  {item.unit && (
                                    <span className="ml-0.5 text-[10.5px] font-normal text-ink-muted">
                                      /{item.unit}
                                    </span>
                                  )}
                                </>
                              )
                            : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink-secondary">
                        {item.sell_price
                          ? (
                              <>
                                {formatMoney(item.sell_price, item.currency_code)}
                                {item.unit && (
                                  <span className="ml-0.5 text-[10.5px] font-normal text-ink-muted">
                                    /{item.unit}
                                  </span>
                                )}
                              </>
                            )
                          : "—"}
                      </td>
                      <td className="hidden px-4 py-2.5 text-right font-technical text-[11px] text-ink-muted lg:table-cell">
                        {formatDateTime(item.updated_at)}
                      </td>
                      <td
                        className="px-4 py-2.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            title={
                              isEn
                                ? "View 24-month chart"
                                : "Xem biểu đồ 24 tháng"
                            }
                            onClick={() => setSelectedItem(item)}
                          >
                            <TrendingUp className="size-3.5 text-brand" />
                          </Button>
                          {onAddToSimulator && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => onAddToSimulator(item)}
                            >
                              <FlaskConical className="size-3" />
                              <span className="hidden sm:inline">
                                {isEn ? "Simulate" : "Mô phỏng"}
                              </span>
                            </Button>
                          )}
                          {onAddToPortfolio && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => onAddToPortfolio(item)}
                            >
                              <Plus className="size-3" />
                              <span className="hidden sm:inline">
                                {isEn ? "Add" : "Danh mục"}
                              </span>
                            </Button>
                          )}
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

      {selectedItem && (
        <Modal
          open
          onClose={() => setSelectedItem(null)}
          title={
            selectedItem.asset_class === "bank_rate"
              ? isEn
                ? `Growth reference (100M VND): ${selectedItem.symbol}`
                : `Đường tăng trưởng tham chiếu 100 triệu: ${selectedItem.symbol}`
              : isEn
                ? `Price history: ${selectedItem.symbol}`
                : `Lịch sử giá: ${selectedItem.symbol}`
          }
          size="lg"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {selectedItem.asset_class === "bank_rate" ? (
                <p className="text-xs text-ink-muted">
                  {isEn
                    ? `Reference compound growth curve of 100,000,000 VND at ${selectedItem.annual_rate ?? 0}%/year.`
                    : `Đường tăng trưởng lãi kép tham chiếu cho mốc gốc 100.000.000 ₫ với lãi suất ${selectedItem.annual_rate ?? 0}%/năm.`}
                </p>
              ) : (
                <p className="text-xs text-ink-muted">
                  {selectedItem.name}
                </p>
              )}
              <SegmentedControl
                size="sm"
                ariaLabel={isEn ? "Market history period" : "Khung thời gian"}
                value={historyRange}
                onChange={setHistoryRange}
                options={[
                  { value: "7d", label: isEn ? "7D" : "7N" },
                  { value: "30d", label: isEn ? "1M" : "1T" },
                  { value: "90d", label: isEn ? "3M" : "3T" },
                  { value: "365d", label: isEn ? "1Y" : "1N" },
                  { value: "24m", label: isEn ? "2Y" : "2N" },
                ]}
              />
            </div>
            {historyQuery.isLoading ? (
              <Spinner
                label={
                  isEn ? "Loading price history…" : "Đang tải chuỗi giá…"
                }
              />
            ) : (
              <ValueVsCostLineChart
                points={(historyQuery.data?.points ?? []).map((p) => ({
                  ...p,
                  as_of_date: p.price_date || p.as_of_date,
                  total_value: p.price ?? p.total_value,
                }))}
                currency={selectedItem.currency_code || "VND"}
                isEn={isEn}
                height={230}
                showCostLine={false}
              />
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
