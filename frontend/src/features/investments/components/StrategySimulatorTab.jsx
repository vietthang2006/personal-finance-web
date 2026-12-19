import { useEffect, useState } from "react";
import { Play, Sparkles } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  FormError,
  Input,
  MoneyInput,
  SegmentedControl,
  Spinner,
  StatTile,
} from "@/shared/components";
import { formatCompactNumber, formatMoney } from "@/shared/lib/formatMoney";
import { useRunSimulation } from "../hooks";

const PRESET_WEIGHTS = {
  conservative: { savings_pct: 70, gold_pct: 20, equity_pct: 10 },
  balanced: { savings_pct: 40, gold_pct: 30, equity_pct: 30 },
  growth: { savings_pct: 15, gold_pct: 25, equity_pct: 60 },
};

function FanProjectionChart({ timeline = [] }) {
  if (timeline.length < 2) return null;

  const width = 720;
  const height = 250;
  const padX = 48;
  const padY = 22;

  const allVals = timeline.flatMap((t) => [
    Number(t.projected_net_worth_p10),
    Number(t.projected_net_worth_p90),
    Number(t.cash_only_net_worth),
  ]);
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const range = Math.max(1, maxV - minV);

  const toX = (i) => padX + (i / (timeline.length - 1)) * (width - padX * 2);
  const toY = (v) => padY + (1 - (v - minV) / range) * (height - padY * 2);

  const p90Pts = timeline.map((t, i) => `${toX(i).toFixed(1)},${toY(Number(t.projected_net_worth_p90)).toFixed(1)}`);
  const p10RevPts = [...timeline]
    .reverse()
    .map((t, revIdx) => {
      const i = timeline.length - 1 - revIdx;
      return `${toX(i).toFixed(1)},${toY(Number(t.projected_net_worth_p10)).toFixed(1)}`;
    });

  const fanPolygon = `M ${p90Pts.join(" L ")} L ${p10RevPts.join(" L ")} Z`;
  const p50Line = timeline
    .map((t, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(Number(t.projected_net_worth_p50)).toFixed(1)}`)
    .join(" ");
  const cashLine = timeline
    .map((t, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(Number(t.cash_only_net_worth)).toFixed(1)}`)
    .join(" ");

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full">
        {[0, 0.5, 1].map((t) => {
          const y = padY + t * (height - padY * 2);
          const v = maxV - t * (maxV - minV);
          return (
            <g key={t}>
              <line
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="var(--color-border-soft)"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 6}
                y={y + 3}
                textAnchor="end"
                fill="var(--color-ink-muted)"
                className="font-technical text-[10px]"
              >
                {formatCompactNumber(v)}
              </text>
            </g>
          );
        })}

        {/* P10 -> P90 Shaded Uncertainty Fan */}
        <path d={fanPolygon} fill="var(--color-brand)" fillOpacity="0.16" />

        {/* Cash-only Baseline */}
        <path
          d={cashLine}
          fill="none"
          stroke="var(--color-ink-muted)"
          strokeWidth={1.75}
          strokeDasharray="5 4"
        />

        {/* Median P50 Net Worth */}
        <path
          d={p50Line}
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth={2.6}
          strokeLinecap="round"
        />

        {/* Start / End Dates */}
        <text x={padX} y={height - 4} fill="var(--color-ink-muted)" className="font-technical text-[10px]">
          {timeline[0].label_date}
        </text>
        <text
          x={width - padX}
          y={height - 4}
          textAnchor="end"
          fill="var(--color-ink-muted)"
          className="font-technical text-[10px]"
        >
          {timeline[timeline.length - 1].label_date}
        </text>
      </svg>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-brand" />
          <span>Kỳ vọng trung vị (P50)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-xs bg-brand/20" />
          <span>Vùng kịch bản P10 – P90 (1.000 lượt Monte Carlo)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-ink-muted" />
          <span>Giữ nguyên tiền mặt (không đầu tư)</span>
        </span>
      </div>
    </div>
  );
}

export default function StrategySimulatorTab() {
  const simMutation = useRunSimulation();

  const [strategy, setStrategy] = useState("balanced");
  const [weights, setWeights] = useState(PRESET_WEIGHTS.balanced);
  const [initialCapital, setInitialCapital] = useState("50000000");
  const [monthlyDca, setMonthlyDca] = useState("5000000");
  const [years, setYears] = useState("5");
  const [targetNetWorth, setTargetNetWorth] = useState("500000000");
  const [annualRebalance, setAnnualRebalance] = useState(true);
  const [includeExisting, setIncludeExisting] = useState(true);
  const [error, setError] = useState("");

  function handleSelectStrategy(next) {
    setStrategy(next);
    if (PRESET_WEIGHTS[next]) {
      setWeights(PRESET_WEIGHTS[next]);
    }
  }

  async function executeSimulation() {
    setError("");
    const weightSum =
      Number(weights.savings_pct) +
      Number(weights.gold_pct) +
      Number(weights.equity_pct);
    if (strategy === "custom" && Math.abs(weightSum - 100) > 0.01) {
      setError(`Tổng tỷ trọng 3 nhóm phải đúng 100% (hiện tại: ${weightSum}%).`);
      return;
    }

    try {
      await simMutation.mutateAsync({
        strategy,
        weights: strategy === "custom" ? weights : null,
        initial_capital: String(initialCapital || "0"),
        include_existing_portfolio: includeExisting,
        monthly_dca: String(monthlyDca || "0"),
        years: Math.max(1, Math.min(20, Number(years) || 3)),
        annual_rebalance: annualRebalance,
        n_simulations: 1000,
        target_net_worth: targetNetWorth ? String(targetNetWorth) : null,
        savings_symbol: "TCB_12M",
        gold_symbol: "NHAN_9999",
        equity_symbol: "E1VFVN30",
      });
    } catch (err) {
      setError(err?.message || "Không thể chạy mô phỏng lúc này.");
    }
  }

  useEffect(() => {
    simMutation.mutate({
      strategy: "balanced",
      weights: null,
      initial_capital: "50000000",
      include_existing_portfolio: true,
      monthly_dca: "5000000",
      years: 5,
      annual_rebalance: true,
      n_simulations: 1000,
      target_net_worth: "500000000",
      savings_symbol: "TCB_12M",
      gold_symbol: "NHAN_9999",
      equity_symbol: "E1VFVN30",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const res = simMutation.data;
  const currency = res?.currency || "VND";

  return (
    <div className="space-y-5">
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-card-title text-ink-primary">
              Mô phỏng Chiến lược Đầu tư & Dự phóng Tài sản ròng
            </h2>
            <p className="text-xs text-ink-muted">
              Chế độ nháp — chạy 1.000 kịch bản Monte Carlo GBM + Backtest 24 tháng thực tế, không thay đổi dữ liệu thật.
            </p>
          </div>
          <Badge variant="brand" size="sm">
            <Sparkles className="size-3" />
            <span>Monte Carlo · 1.000 kịch bản</span>
          </Badge>
        </div>

        <FormError message={error} />

        <SegmentedControl
          size="sm"
          ariaLabel="Chiến lược phân bổ"
          value={strategy}
          onChange={handleSelectStrategy}
          options={[
            { value: "conservative", label: "An toàn (70/20/10)" },
            { value: "balanced", label: "Cân bằng (40/30/30)" },
            { value: "growth", label: "Tăng trưởng (15/25/60)" },
            { value: "custom", label: "Tùy chỉnh" },
          ]}
        />

        {strategy === "custom" && (
          <div className="grid grid-cols-3 gap-3 rounded-[12px] border border-border bg-surface-2 p-3">
            <Input
              label="Tiết kiệm (%)"
              type="number"
              min="0"
              max="100"
              value={weights.savings_pct}
              onChange={(e) =>
                setWeights({ ...weights, savings_pct: Number(e.target.value) })
              }
              containerClassName=""
            />
            <Input
              label="Vàng (%)"
              type="number"
              min="0"
              max="100"
              value={weights.gold_pct}
              onChange={(e) =>
                setWeights({ ...weights, gold_pct: Number(e.target.value) })
              }
              containerClassName=""
            />
            <Input
              label="Cổ phiếu / ETF (%)"
              type="number"
              min="0"
              max="100"
              value={weights.equity_pct}
              onChange={(e) =>
                setWeights({ ...weights, equity_pct: Number(e.target.value) })
              }
              containerClassName=""
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MoneyInput
            label="Vốn đầu tư ban đầu (VND)"
            value={initialCapital}
            onChange={(e) => setInitialCapital(e.target.value)}
            currency="VND"
          />
          <MoneyInput
            label="Góp đều hàng tháng DCA (VND)"
            value={monthlyDca}
            onChange={(e) => setMonthlyDca(e.target.value)}
            currency="VND"
          />
          <Input
            label="Thời gian đầu tư (1–20 năm)"
            type="number"
            min="1"
            max="20"
            value={years}
            onChange={(e) => setYears(e.target.value)}
            containerClassName=""
          />
          <MoneyInput
            label="Mốc Net Worth mục tiêu (VND)"
            value={targetNetWorth}
            onChange={(e) => setTargetNetWorth(e.target.value)}
            currency="VND"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={annualRebalance}
                onChange={(e) => setAnnualRebalance(e.target.checked)}
                className="size-4 accent-brand"
              />
              <span>Tái cân bằng hàng năm</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeExisting}
                onChange={(e) => setIncludeExisting(e.target.checked)}
                className="size-4 accent-brand"
              />
              <span>Ghép vào tài sản & dư nợ thật hiện có</span>
            </label>
          </div>

          <Button size="sm" onClick={executeSimulation} loading={simMutation.isPending}>
            <Play className="size-3.5" />
            <span>Chạy mô phỏng</span>
          </Button>
        </div>
      </Card>

      {simMutation.isPending && !res ? (
        <Spinner label="Đang chạy 1.000 kịch bản Monte Carlo…" />
      ) : res ? (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              label={`Kỳ vọng trung vị P50 (${res.years} năm)`}
              value={formatMoney(res.final_p50, currency)}
              valueClassName="text-income"
              sub={`Lãi P50: +${formatMoney(res.total_return_p50_amount, currency)} (${res.total_return_p50_pct.toFixed(1)}%)`}
            />
            <StatTile
              label="Tăng trưởng kép (CAGR)"
              value={`${res.cagr_p50_pct.toFixed(2)}%/năm`}
              sub={`P10: ${formatCompactNumber(res.final_p10)} · P90: ${formatCompactNumber(res.final_p90)}`}
            />
            <StatTile
              label="Xác suất thắng tiết kiệm NH"
              value={`${res.win_rate_vs_savings_pct.toFixed(1)}%`}
              valueClassName="text-brand-700"
              sub={`Max Drawdown trung vị: −${res.median_max_drawdown_pct.toFixed(1)}%`}
            />
            <StatTile
              label="Rút ngắn thời gian đạt mốc"
              value={
                res.milestone?.months_saved != null
                  ? `Sớm hơn ${res.milestone.months_saved} tháng`
                  : res.milestone?.strategy_p50_date
                    ? `Đạt ${res.milestone.strategy_p50_date}`
                    : "Chưa chạm mốc"
              }
              sub={
                res.milestone?.strategy_p50_date
                  ? `Dự kiến P50: ${res.milestone.strategy_p50_date}`
                  : "Tăng DCA hoặc thời gian đầu tư"
              }
            />
          </div>

          {/* Fan Chart */}
          <Card padding="md" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-card-title text-ink-primary">
                Biểu đồ quạt dự phóng Tài sản ròng (True Net Worth)
              </h3>
              <span className="font-technical text-xs text-ink-muted">
                Net Worth khởi điểm: {formatMoney(res.starting_net_worth, currency)}
              </span>
            </div>
            <FanProjectionChart timeline={res.timeline} />
          </Card>

          {/* Historical Backtest Summary */}
          {res.backtest && (
            <Card padding="md" tint="raised" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink-primary">
                  Kiểm thử lịch sử thực tế ({res.backtest.months_tested} tháng gần nhất)
                </h3>
                <span className="font-technical text-xs text-ink-muted">
                  {res.backtest.start_date} → {res.backtest.end_date}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-ink-muted">Tổng vốn góp</span>
                  <p className="font-semibold text-ink-primary tabular-nums">
                    {formatMoney(res.backtest.contributed_capital, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-ink-muted">Giá trị cuối kỳ</span>
                  <p className="font-semibold text-income tabular-nums">
                    {formatMoney(res.backtest.final_value, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-ink-muted">Lợi nhuận thực tế</span>
                  <p className="font-semibold text-income tabular-nums">
                    +{res.backtest.total_return_pct.toFixed(1)}% ({res.backtest.cagr_pct.toFixed(1)}%/năm)
                  </p>
                </div>
                <div>
                  <span className="text-ink-muted">Sụt giảm tối đa</span>
                  <p className="font-semibold text-expense tabular-nums">
                    −{res.backtest.max_drawdown_pct.toFixed(1)}%
                  </p>
                </div>
              </div>
            </Card>
          )}
        </>
      ) : null}
    </div>
  );
}
