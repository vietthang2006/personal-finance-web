import { useState } from "react";
import { RefreshCw, TrendingUp } from "lucide-react";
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
import {
  useMarketCatalog,
  useMarketHistory,
  useSyncMarketPrices,
} from "../hooks";

const CLASS_LABEL = {
  gold: "Vàng",
  stock: "Cổ phiếu",
  fund: "Quỹ / ETF",
  bank_rate: "Lãi suất NH",
};

function PriceHistoryChart({ points = [] }) {
  if (points.length < 2) {
    return (
      <p className="py-8 text-center text-xs text-ink-muted">
        Chưa đủ dữ liệu lịch sử để vẽ biểu đồ.
      </p>
    );
  }
  const vals = points.map((p) => Number(p.price));
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = Math.max(1, max - min);
  const w = 520;
  const h = 180;
  const padX = 16;
  const padY = 18;
  const d = points
    .map((p, i) => {
      const x = padX + (i / (points.length - 1)) * (w - padX * 2);
      const y = padY + (1 - (Number(p.price) - min) / range) * (h - padY * 2);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full">
        <path
          d={d}
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="flex justify-between font-technical text-[11px] text-ink-muted">
        <span>{points[0].price_date} ({formatMoney(points[0].price, "VND")})</span>
        <span>
          {points[points.length - 1].price_date} (
          {formatMoney(points[points.length - 1].price, "VND")})
        </span>
      </div>
    </div>
  );
}

export default function MarketCatalogTab() {
  const [filter, setFilter] = useState("all");
  const [selectedSymbol, setSelectedSymbol] = useState(null);
  const [syncMsg, setSyncMsg] = useState("");

  const { data: catalog = [], isLoading } = useMarketCatalog(
    filter === "all" ? undefined : filter
  );
  const historyQuery = useMarketHistory(selectedSymbol, Boolean(selectedSymbol));
  const syncMutation = useSyncMarketPrices();

  async function handleSync() {
    setSyncMsg("");
    try {
      const res = await syncMutation.mutateAsync({ force: false });
      setSyncMsg(res?.message || `Đã đồng bộ ${res?.updated_count ?? 0} mã thị trường.`);
    } catch (err) {
      setSyncMsg(err?.message || "Không thể đồng bộ giá thị trường lúc này.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          size="sm"
          ariaLabel="Lọc nhóm tài sản thị trường"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "Tất cả (26 mã)" },
            { value: "gold", label: "Vàng" },
            { value: "stock", label: "Cổ phiếu" },
            { value: "fund", label: "Quỹ / ETF" },
            { value: "bank_rate", label: "Lãi suất NH" },
          ]}
        />

        <Button
          size="sm"
          variant="secondary"
          loading={syncMutation.isPending}
          onClick={handleSync}
        >
          <RefreshCw className="size-3.5" />
          <span>Đồng bộ giá VN</span>
        </Button>
      </div>

      {syncMsg && (
        <div className="rounded-[10px] border border-brand-border bg-brand-soft/60 px-3.5 py-2 text-xs text-brand-700">
          {syncMsg}
        </div>
      )}

      {isLoading ? (
        <Spinner label="Đang tải bảng giá tham chiếu thị trường VN…" />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-soft bg-surface-2 text-[11px] text-ink-muted">
                <tr>
                  <th className="px-4 py-2.5">Mã</th>
                  <th className="px-4 py-2.5">Tên tài sản</th>
                  <th className="px-4 py-2.5">Nhóm</th>
                  <th className="px-4 py-2.5 text-right">Giá mua / Lãi suất</th>
                  <th className="px-4 py-2.5 text-right">Giá bán</th>
                  <th className="hidden px-4 py-2.5 text-right md:table-cell">Cập nhật</th>
                  <th className="px-4 py-2.5 text-right">Lịch sử</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft tabular-nums">
                {catalog.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-2/60">
                    <td className="px-4 py-2.5 font-technical font-semibold text-ink-primary">
                      {item.symbol}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-ink-primary">
                      {item.name}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant="neutral" size="sm">
                        {CLASS_LABEL[item.asset_class] ?? item.asset_class}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-ink-primary">
                      {item.asset_class === "bank_rate"
                        ? `${item.annual_rate ?? 0}%/năm`
                        : item.buy_price
                          ? formatMoney(item.buy_price, item.currency_code)
                          : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right text-ink-secondary">
                      {item.sell_price
                        ? formatMoney(item.sell_price, item.currency_code)
                        : "—"}
                    </td>
                    <td className="hidden px-4 py-2.5 text-right font-technical text-[11px] text-ink-muted md:table-cell">
                      {formatDateTime(item.updated_at)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {item.asset_class !== "bank_rate" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedSymbol(item.symbol)}
                        >
                          <TrendingUp className="size-3.5 text-brand" />
                          <span>24T</span>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {selectedSymbol && (
        <Modal
          open
          onClose={() => setSelectedSymbol(null)}
          title={`Lịch sử giá 24 tháng: ${selectedSymbol}`}
          size="lg"
        >
          {historyQuery.isLoading ? (
            <Spinner label="Đang tải chuỗi giá…" />
          ) : (
            <PriceHistoryChart points={historyQuery.data?.points ?? []} />
          )}
        </Modal>
      )}
    </div>
  );
}
