import { useEffect, useMemo, useState } from "react";
import { Equal, Play, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  FormError,
  Input,
  MoneyInput,
  ProgressBar,
  SegmentedControl,
  Spinner,
  StatTile,
} from "@/shared/components";
import { formatCompactNumber, formatMoney } from "@/shared/lib/formatMoney";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useMarketCatalog, useRunSimulation } from "../hooks";

const DEFAULT_CUSTOM_ALLOCATIONS = [
  { symbol: "FPT", weight_pct: 35 },
  { symbol: "VCB", weight_pct: 20 },
  { symbol: "NHAN_9999", weight_pct: 25 },
  { symbol: "TCB_12M", weight_pct: 20 },
];

function FanProjectionChart({
  timeline = [],
  viewMode = "net_worth", // "net_worth" | "portfolio"
  currency = "VND",
  isEn = false,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!timeline || timeline.length < 2) return null;

  const p10Key =
    viewMode === "portfolio" ? "p10_value" : "projected_net_worth_p10";
  const p50Key =
    viewMode === "portfolio" ? "p50_value" : "projected_net_worth_p50";
  const p90Key =
    viewMode === "portfolio" ? "p90_value" : "projected_net_worth_p90";
  const cashKey =
    viewMode === "portfolio" ? "contributed_capital" : "cash_only_net_worth";

  const width = 680;
  const height = 260;
  const padL = 56;
  const padR = 16;
  const padT = 20;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const readVal = (t, key, fallbackKey) =>
    Number(t[key] ?? (fallbackKey ? t[fallbackKey] : 0) ?? 0);

  const allVals = timeline.flatMap((t) => [
    readVal(t, p10Key, "projected_net_worth_p10"),
    readVal(t, p90Key, "projected_net_worth_p90"),
    readVal(t, cashKey, "cash_only_net_worth"),
  ]);
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const range = Math.max(1, maxV - minV);

  const toX = (i) => padL + (i / (timeline.length - 1)) * plotW;
  const toY = (v) => padT + (1 - (v - minV) / range) * plotH;

  const p90Pts = timeline.map(
    (t, i) =>
      `${toX(i).toFixed(1)},${toY(readVal(t, p90Key, "projected_net_worth_p90")).toFixed(1)}`,
  );
  const p10RevPts = [...timeline].reverse().map((t, revIdx) => {
    const i = timeline.length - 1 - revIdx;
    return `${toX(i).toFixed(1)},${toY(readVal(t, p10Key, "projected_net_worth_p10")).toFixed(1)}`;
  });

  const fanPolygon = `M ${p90Pts.join(" L ")} L ${p10RevPts.join(" L ")} Z`;
  const p50Line = timeline
    .map(
      (t, i) =>
        `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(readVal(t, p50Key, "projected_net_worth_p50")).toFixed(1)}`,
    )
    .join(" ");
  const cashLine = timeline
    .map(
      (t, i) =>
        `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(readVal(t, cashKey, "cash_only_net_worth")).toFixed(1)}`,
    )
    .join(" ");

  const activePoint =
    hoverIdx !== null && timeline[hoverIdx] ? timeline[hoverIdx] : null;
  const activeX = activePoint ? toX(hoverIdx) : 0;

  function handleMouseMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padL, Math.min(width - padR, relX));
    const idx = Math.round(((clamped - padL) / plotW) * (timeline.length - 1));
    setHoverIdx(Math.max(0, Math.min(timeline.length - 1, idx)));
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {[0, 0.5, 1].map((t) => {
            const y = padT + t * plotH;
            const v = maxV - t * (maxV - minV);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y}
                  y2={y}
                  stroke="var(--color-border-soft)"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="var(--color-ink-muted)"
                  className="font-technical text-[10px]"
                >
                  {formatCompactNumber(v)}
                </text>
              </g>
            );
          })}

          <path d={fanPolygon} fill="var(--color-brand)" fillOpacity="0.16" />

          <path
            d={cashLine}
            fill="none"
            stroke="var(--color-ink-muted)"
            strokeWidth={1.75}
            strokeDasharray="5 4"
          />

          <path
            d={p50Line}
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth={2.5}
            strokeLinecap="round"
          />

          {activePoint && (
            <g>
              <line
                x1={activeX}
                x2={activeX}
                y1={padT}
                y2={padT + plotH}
                stroke="var(--color-border-strong)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <circle
                cx={activeX}
                cy={toY(readVal(activePoint, p50Key, "projected_net_worth_p50"))}
                r={4.5}
                fill="var(--color-brand)"
                stroke="var(--color-surface)"
                strokeWidth={2}
              />
            </g>
          )}

          <text
            x={padL}
            y={height - 6}
            fill="var(--color-ink-muted)"
            className="font-technical text-[10px]"
          >
            {timeline[0].label_date}
          </text>
          <text
            x={width - padR}
            y={height - 6}
            textAnchor="end"
            fill="var(--color-ink-muted)"
            className="font-technical text-[10px]"
          >
            {timeline[timeline.length - 1].label_date}
          </text>
        </svg>

        {activePoint && (
          <div
            className="pointer-events-none absolute top-1 z-10 min-w-[186px] rounded-[10px] border border-border bg-surface/95 px-3 py-2 text-[11px] shadow-popover backdrop-blur-xs"
            style={{
              left:
                activeX > width * 0.62
                  ? undefined
                  : `${Math.min(68, (activeX / width) * 100 + 2)}%`,
              right:
                activeX > width * 0.62
                  ? `${Math.min(68, ((width - activeX) / width) * 100 + 2)}%`
                  : undefined,
            }}
          >
            <p className="mb-1 font-technical font-semibold text-ink-primary">
              {activePoint.label_date}
            </p>
            <div className="space-y-0.5 tabular-nums">
              <div className="flex justify-between gap-3">
                <span className="text-ink-muted">P90:</span>
                <span className="font-medium text-income">
                  {formatMoney(
                    readVal(activePoint, p90Key, "projected_net_worth_p90"),
                    currency,
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-ink-muted">P50:</span>
                <span className="font-semibold text-brand-700">
                  {formatMoney(
                    readVal(activePoint, p50Key, "projected_net_worth_p50"),
                    currency,
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-ink-muted">P10:</span>
                <span className="text-ink-secondary">
                  {formatMoney(
                    readVal(activePoint, p10Key, "projected_net_worth_p10"),
                    currency,
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-3 border-t border-border-soft pt-1">
                <span className="text-ink-muted">
                  {viewMode === "portfolio"
                    ? isEn
                      ? "Capital"
                      : "Vốn góp"
                    : isEn
                      ? "Cash only"
                      : "Tiền mặt"}
                  :
                </span>
                <span className="text-ink-secondary">
                  {formatMoney(
                    readVal(activePoint, cashKey, "cash_only_net_worth"),
                    currency,
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-brand" />
          <span>{isEn ? "Median (P50)" : "Kỳ vọng trung vị (P50)"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-xs bg-brand/20" />
          <span>
            {isEn
              ? "P10 – P90 range (1,000 runs)"
              : "Vùng kịch bản P10 – P90 (1.000 lượt)"}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-ink-muted" />
          <span>
            {viewMode === "portfolio"
              ? isEn
                ? "Contributed capital"
                : "Tổng vốn góp"
              : isEn
                ? "Cash only (uninvested)"
                : "Giữ tiền mặt (không đầu tư)"}
          </span>
        </span>
      </div>
    </div>
  );
}

export default function StrategySimulatorTab({
  pendingSymbol = null,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const simMutation = useRunSimulation();
  const { data: catalog = [] } = useMarketCatalog();

  const [mode, setMode] = useState(pendingSymbol ? "custom" : "preset"); // "preset" | "custom"
  const [strategy, setStrategy] = useState("balanced");
  const [customAllocations, setCustomAllocations] = useState(() => {
    if (!pendingSymbol) return DEFAULT_CUSTOM_ALLOCATIONS;
    if (DEFAULT_CUSTOM_ALLOCATIONS.some((a) => a.symbol === pendingSymbol)) {
      return DEFAULT_CUSTOM_ALLOCATIONS;
    }
    const next = [...DEFAULT_CUSTOM_ALLOCATIONS, { symbol: pendingSymbol, weight_pct: 0 }];
    const equal = Math.floor((100 / next.length) * 10) / 10;
    const remainder = Number((100 - equal * (next.length - 1)).toFixed(1));
    return next.map((row, idx) => ({
      ...row,
      weight_pct: idx === next.length - 1 ? remainder : equal,
    }));
  });
  const [pickerSymbol, setPickerSymbol] = useState("");
  const [initialCapital, setInitialCapital] = useState("50000000");
  const [monthlyDca, setMonthlyDca] = useState("3000000");
  const [years, setYears] = useState("5");
  const [targetNetWorth, setTargetNetWorth] = useState("500000000");
  const [annualRebalance, setAnnualRebalance] = useState(true);
  const [includeExisting, setIncludeExisting] = useState(true);
  const [chartView, setChartView] = useState("net_worth"); // "net_worth" | "portfolio"
  const [error, setError] = useState("");

  const catalogBySymbol = useMemo(() => {
    const map = {};
    for (const item of catalog) map[item.symbol] = item;
    return map;
  }, [catalog]);

  const availableToAdd = useMemo(() => {
    const used = new Set(customAllocations.map((a) => a.symbol));
    return catalog.filter((c) => !used.has(c.symbol));
  }, [catalog, customAllocations]);

  const totalWeight = useMemo(
    () =>
      customAllocations.reduce((sum, a) => sum + (Number(a.weight_pct) || 0), 0),
    [customAllocations],
  );
  const isWeightValid = Math.abs(totalWeight - 100) < 0.01;

  function handleAddSymbol() {
    const sym = pickerSymbol || availableToAdd[0]?.symbol;
    if (!sym || customAllocations.length >= 12) return;
    if (customAllocations.some((a) => a.symbol === sym)) return;
    setCustomAllocations((prev) => [...prev, { symbol: sym, weight_pct: 0 }]);
    setPickerSymbol("");
  }

  function handleRemoveSymbol(sym) {
    setCustomAllocations((prev) => prev.filter((a) => a.symbol !== sym));
  }

  function handleClearAllSymbols() {
    setCustomAllocations([]);
    setError("");
  }

  function handleUpdateWeight(sym, val) {
    const num = Math.max(0, Math.min(100, Number(val) || 0));
    setCustomAllocations((prev) =>
      prev.map((a) => (a.symbol === sym ? { ...a, weight_pct: num } : a)),
    );
  }

  function handleEqualSplit() {
    if (customAllocations.length === 0) return;
    const count = customAllocations.length;
    const equal = Math.floor((100 / count) * 10) / 10;
    const remainder = Number((100 - equal * (count - 1)).toFixed(1));
    setCustomAllocations((prev) =>
      prev.map((a, idx) => ({
        ...a,
        weight_pct: idx === count - 1 ? remainder : equal,
      })),
    );
  }

  async function executeSimulation() {
    setError("");
    if (mode === "custom") {
      if (customAllocations.length === 0) {
        setError(
          isEn
            ? "Please add at least 1 asset."
            : "Vui lòng chọn ít nhất 1 mã đầu tư.",
        );
        return;
      }
      if (!isWeightValid) {
        setError(
          isEn
            ? `Total allocation must equal 100% (currently ${totalWeight.toFixed(1)}%).`
            : `Tổng tỷ trọng các mã phải đúng 100% (hiện tại: ${totalWeight.toFixed(1)}%).`,
        );
        return;
      }
    }

    try {
      await simMutation.mutateAsync({
        strategy: mode === "custom" ? "custom" : strategy,
        custom_allocations:
          mode === "custom"
            ? customAllocations.map((a) => ({
                symbol: a.symbol,
                weight_pct: Number(a.weight_pct),
              }))
            : undefined,
        initial_capital: String(initialCapital || "0"),
        include_existing_portfolio: includeExisting,
        monthly_dca: String(monthlyDca || "0"),
        years: Math.max(1, Math.min(20, Number(years) || 3)),
        annual_rebalance: annualRebalance,
        n_simulations: 1000,
        target_net_worth: targetNetWorth ? String(targetNetWorth) : null,
      });
    } catch (err) {
      setError(
        err?.message ||
          (isEn
            ? "Could not run simulation right now."
            : "Không thể chạy mô phỏng lúc này."),
      );
    }
  }

  // Run initial default simulation once on mount
  useEffect(() => {
    simMutation.mutate({
      strategy: "balanced",
      initial_capital: "50000000",
      include_existing_portfolio: true,
      monthly_dca: "3000000",
      years: 5,
      annual_rebalance: true,
      n_simulations: 1000,
      target_net_worth: "500000000",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const res = simMutation.data;
  const currency = res?.currency || "VND";
  const initialCapNum = Number(initialCapital || 0);
  const milestonePct = (() => {
    if (!res?.milestone || !res?.starting_net_worth || !targetNetWorth) {
      return 0;
    }
    const target = Number(targetNetWorth);
    if (target <= 0) return 0;
    return Math.min(100, Math.max(0, (Number(res.final_p50 ?? 0) / target) * 100));
  })();

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[400px_1fr]">
      {/* LEFT COLUMN — Portfolio Builder */}
      <Card padding="md" className="space-y-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-card-title text-ink-primary">
              {isEn ? "Portfolio Builder" : "Trình dựng danh mục thử"}
            </h2>
            <Badge variant="brand" size="sm">
              <Sparkles className="size-3" />
              <span>1,000 GBM</span>
            </Badge>
          </div>
          <p className="text-[11px] text-ink-muted">
            {isEn
              ? "Sandbox mode — test custom VN tickers without modifying real records."
              : "Chế độ nháp — thử phân bổ các mã VN mà không làm thay đổi dữ liệu thật."}
          </p>
        </div>

        <FormError message={error} />

        {/* Mode Toggle: Preset vs Custom */}
        <SegmentedControl
          size="sm"
          ariaLabel={isEn ? "Simulation mode" : "Chế độ mô phỏng"}
          value={mode}
          onChange={setMode}
          options={[
            {
              value: "preset",
              label: isEn ? "Suggested presets" : "Mẫu gợi ý",
            },
            {
              value: "custom",
              label: isEn ? "Custom tickers" : "Tự chọn danh mục",
              count: customAllocations.length,
            },
          ]}
        />

        {mode === "preset" ? (
          <SegmentedControl
            size="sm"
            ariaLabel={isEn ? "Preset strategy" : "Chiến lược mẫu"}
            value={strategy}
            onChange={setStrategy}
            options={[
              {
                value: "conservative",
                label: isEn ? "Safe" : "An toàn",
              },
              {
                value: "balanced",
                label: isEn ? "Balanced" : "Cân bằng",
              },
              {
                value: "growth",
                label: isEn ? "Growth" : "Tăng trưởng",
              },
            ]}
          />
        ) : (
          <div className="space-y-3 rounded-[12px] border border-border bg-surface-2 p-3">
            {/* Add Ticker Picker */}
            <div className="flex items-center gap-2">
              <select
                value={pickerSymbol}
                onChange={(e) => setPickerSymbol(e.target.value)}
                className="h-9 min-w-0 flex-1 rounded-[9px] border border-border bg-surface px-2.5 text-xs text-ink-primary focus:border-brand focus:outline-none"
              >
                <option value="">
                  {isEn ? "Select VN symbol…" : "Chọn mã đầu tư VN…"}
                </option>
                {availableToAdd.map((item) => (
                  <option key={item.symbol} value={item.symbol}>
                    {item.symbol} — {item.name}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleAddSymbol}
                disabled={
                  customAllocations.length >= 12 || availableToAdd.length === 0
                }
              >
                <Plus className="size-3.5" />
                <span>{isEn ? "Add" : "Thêm"}</span>
              </Button>
            </div>

            {/* Allocation Rows */}
            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-0.5">
              {customAllocations.length === 0 ? (
                <div className="rounded-[10px] border border-dashed border-border bg-surface px-3 py-5 text-center text-xs text-ink-muted">
                  {isEn
                    ? "No tickers selected. Pick a VN symbol above and click Add."
                    : "Chưa có mã nào trong danh mục. Hãy chọn mã ở trên và bấm Thêm."}
                </div>
              ) : (
                customAllocations.map((row) => {
                  const info = catalogBySymbol[row.symbol];
                  const allocatedVnd =
                    (initialCapNum * (Number(row.weight_pct) || 0)) / 100;
                  return (
                    <div
                      key={row.symbol}
                      className="space-y-1.5 rounded-[10px] border border-border-soft bg-surface p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-technical font-semibold text-ink-primary">
                            {row.symbol}
                          </span>
                          {info && (
                            <span className="ml-1.5 truncate text-[11px] text-ink-muted">
                              {info.name}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveSymbol(row.symbol)}
                          className="cursor-pointer rounded p-1 text-ink-muted hover:bg-surface-2 hover:text-danger"
                          aria-label={isEn ? "Remove symbol" : "Xóa mã"}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          value={row.weight_pct}
                          onChange={(e) =>
                            handleUpdateWeight(row.symbol, e.target.value)
                          }
                          className="h-1.5 flex-1 cursor-pointer accent-brand"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={row.weight_pct}
                            onChange={(e) =>
                              handleUpdateWeight(row.symbol, e.target.value)
                            }
                            className="h-7 w-14 rounded-[7px] border border-border bg-surface-2 px-1.5 text-right font-technical text-xs text-ink-primary"
                          />
                          <span className="text-[11px] text-ink-muted">%</span>
                        </div>
                      </div>

                      <p className="text-right font-technical text-[10.5px] text-ink-muted">
                        ≈ {formatMoney(allocatedVnd, "VND")}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Total Weight Bar + Equal Split / Clear All */}
            <div className="space-y-1.5 border-t border-border-soft pt-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  className={[
                    "font-semibold tabular-nums",
                    isWeightValid ? "text-income" : "text-warning",
                  ].join(" ")}
                >
                  {isEn ? "Total" : "Tổng tỷ trọng"}: {totalWeight.toFixed(1)}% /
                  100%
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleClearAllSymbols}
                    disabled={customAllocations.length === 0}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[7px] border border-border bg-surface px-2 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface-2 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="size-3" />
                    <span>{isEn ? "Clear all" : "Xóa tất cả"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleEqualSplit}
                    disabled={customAllocations.length === 0}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[7px] border border-border bg-surface px-2 py-1 text-[11px] font-medium text-ink-primary hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Equal className="size-3" />
                    <span>{isEn ? "Equal split" : "Chia đều"}</span>
                  </button>
                </div>
              </div>
              <ProgressBar value={Math.min(100, totalWeight)} />
            </div>
          </div>
        )}

        {/* Capital / DCA / Horizon Inputs */}
        <div className="space-y-3 border-t border-border-soft pt-3">
          <MoneyInput
            label={isEn ? "Initial capital (VND)" : "Vốn đầu tư ban đầu (VND)"}
            value={initialCapital}
            onChange={(e) => setInitialCapital(e.target.value)}
            currency="VND"
          />
          <MoneyInput
            label={isEn ? "Monthly DCA (VND)" : "Góp đều hàng tháng DCA (VND)"}
            value={monthlyDca}
            onChange={(e) => setMonthlyDca(e.target.value)}
            currency="VND"
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={isEn ? "Horizon (yrs)" : "Số năm (1–20)"}
              type="number"
              min="1"
              max="20"
              value={years}
              onChange={(e) => setYears(e.target.value)}
              containerClassName=""
            />
            <div className="flex items-end pb-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
                <input
                  type="checkbox"
                  checked={annualRebalance}
                  onChange={(e) => setAnnualRebalance(e.target.checked)}
                  className="size-4 accent-brand"
                />
                <span>{isEn ? "Rebalance/yr" : "Tái cân bằng"}</span>
              </label>
            </div>
          </div>
          <MoneyInput
            label={
              isEn ? "Target Net Worth (VND)" : "Mục tiêu Net Worth (VND)"
            }
            value={targetNetWorth}
            onChange={(e) => setTargetNetWorth(e.target.value)}
            currency="VND"
          />
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
            <input
              type="checkbox"
              checked={includeExisting}
              onChange={(e) => setIncludeExisting(e.target.checked)}
              className="size-4 accent-brand"
            />
            <span>
              {isEn
                ? "Combine with existing assets & debt"
                : "Ghép vào tài sản & dư nợ thật hiện có"}
            </span>
          </label>
        </div>

        <Button
          size="sm"
          className="w-full"
          onClick={executeSimulation}
          loading={simMutation.isPending}
        >
          <Play className="size-3.5" />
          <span>{isEn ? "Run simulation" : "Chạy mô phỏng"}</span>
        </Button>
      </Card>

      {/* RIGHT COLUMN — Valuation & Net Worth Results */}
      <div className="space-y-4">
        {simMutation.isPending && !res ? (
          <Card padding="lg">
            <Spinner
              label={
                isEn
                  ? "Running 1,000 Monte Carlo scenarios…"
                  : "Đang chạy 1.000 kịch bản Monte Carlo…"
              }
            />
          </Card>
        ) : res ? (
          <>
            {/* 1. Fan Chart */}
            <Card padding="md" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-card-title text-ink-primary">
                    {chartView === "net_worth"
                      ? isEn
                        ? "Projected True Net Worth (P10 / P50 / P90)"
                        : "Biểu đồ quạt dự phóng Tài sản ròng (P10 / P50 / P90)"
                      : isEn
                        ? "Projected Portfolio Value (P10 / P50 / P90)"
                        : "Biểu đồ quạt Giá trị danh mục đầu tư (P10 / P50 / P90)"}
                  </h3>
                  <p className="font-technical text-[11px] text-ink-muted">
                    {isEn ? "Starting Net Worth: " : "Net Worth khởi điểm: "}
                    {formatMoney(res.starting_net_worth, currency)}
                    {Number(res.monthly_dca) > 0 && (
                      <>
                        {" · "}
                        {isEn
                          ? `Includes DCA +${formatMoney(res.monthly_dca, currency)}/mo`
                          : `Gồm góp thêm DCA +${formatMoney(res.monthly_dca, currency)}/tháng`}
                      </>
                    )}
                  </p>
                </div>
                <SegmentedControl
                  size="sm"
                  ariaLabel={isEn ? "Chart view" : "Chế độ biểu đồ"}
                  value={chartView}
                  onChange={setChartView}
                  options={[
                    {
                      value: "net_worth",
                      label: isEn ? "Net Worth" : "Toàn bộ Net Worth",
                    },
                    {
                      value: "portfolio",
                      label: isEn ? "Portfolio" : "Danh mục đầu tư",
                    },
                  ]}
                />
              </div>
              <FanProjectionChart
                timeline={res.timeline}
                viewMode={chartView}
                currency={currency}
                isEn={isEn}
              />
              {Number(res.monthly_dca) > 0 && (
                <p className="border-t border-border-soft pt-2.5 text-[11px] leading-relaxed text-ink-muted">
                  {isEn
                    ? "Chart includes monthly DCA contributions; compare the solid line (P50) against the dashed line (Cash only) to see actual investment gain/loss."
                    : "Biểu đồ bao gồm cả tiền nạp đều hàng tháng (DCA); so đường nét liền (P50) với đường nét đứt (Giữ tiền mặt) để thấy mức lời/lỗ thực."}
                </p>
              )}
            </Card>

            {/* 2. 4 Summary KPIs */}
            {(() => {
              const p50Gain = Number(res.total_return_p50_amount ?? 0);
              const p50Pct = Number(res.total_return_p50_pct ?? 0);
              const cagrPct = Number(res.cagr_p50_pct ?? 0);
              const maxDd = Math.abs(Number(res.median_max_drawdown_pct ?? 0));
              return (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <StatTile
                    label={
                      isEn
                        ? `P50 Net Gain (${res.years} yrs)`
                        : `Lợi ròng P50 (${res.years} năm)`
                    }
                    value={`${p50Gain > 0 ? "+" : ""}${formatMoney(p50Gain, currency)}`}
                    valueClassName={p50Gain >= 0 ? "text-income" : "text-expense"}
                    sub={`${p50Pct > 0 ? "+" : ""}${p50Pct.toFixed(1)}% · ${isEn ? "End" : "Cuối kỳ"}: ${formatCompactNumber(res.final_p50)}`}
                  />
                  <StatTile
                    label={isEn ? "CAGR (P50)" : "CAGR (%/năm)"}
                    value={`${cagrPct > 0 ? "+" : ""}${cagrPct.toFixed(2)}%${isEn ? "/yr" : "/năm"}`}
                    valueClassName={cagrPct >= 0 ? "text-income" : "text-expense"}
                    sub={`P10: ${formatCompactNumber(res.final_p10)} · P90: ${formatCompactNumber(res.final_p90)}`}
                  />
                  <StatTile
                    label={isEn ? "Max Drawdown" : "Sụt giảm tối đa"}
                    value={maxDd > 0 ? `−${maxDd.toFixed(1)}%` : "0.0%"}
                    valueClassName="text-expense"
                    sub={isEn ? "Median peak-to-trough" : "Mức sụt giảm trung vị"}
                  />
                  <StatTile
                    label={
                      isEn ? "Win vs Savings" : "Xác suất thắng tiết kiệm"
                    }
                    value={`${Number(res.win_rate_vs_savings_pct ?? 0).toFixed(1)}%`}
                    valueClassName="text-brand-700"
                    sub={
                      res.milestone?.strategy_p50_date
                        ? isEn
                          ? `Target: ${res.milestone.strategy_p50_date}`
                          : `Đạt mốc: ${res.milestone.strategy_p50_date}`
                        : isEn
                          ? "1,000 scenarios"
                          : "Trên 1.000 kịch bản"
                    }
                  />
                </div>
              );
            })()}

            {/* 3. Detailed Allocation & Estimated Units Table */}
            {Array.isArray(res.assumptions) && res.assumptions.length > 0 && (
              <Card padding="none">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft px-4 py-3">
                  <h3 className="text-sm font-semibold text-ink-primary">
                    {isEn
                      ? "Estimated Asset Breakdown & Model Assumptions"
                      : "Phân bổ chi tiết & Số cổ phiếu/chỉ ước tính"}
                  </h3>
                  {res.initial_investment_base != null && (
                    <span className="text-[11px] text-ink-muted tabular-nums">
                      {isEn ? "Base capital: " : "Tổng vốn phân bổ: "}
                      <strong className="text-ink-secondary">
                        {formatMoney(res.initial_investment_base, currency)}
                      </strong>
                    </span>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border-soft bg-surface-2 text-[11px] text-ink-muted">
                      <tr>
                        <th className="px-4 py-2.5">{isEn ? "Symbol" : "Mã"}</th>
                        <th className="px-4 py-2.5 text-right">
                          {isEn ? "Weight" : "Tỷ trọng"}
                        </th>
                        <th className="px-4 py-2.5 text-right">
                          {isEn ? "Allocated" : "Số tiền phân bổ"}
                        </th>
                        <th className="px-4 py-2.5 text-right">
                          {isEn ? "Est. units" : "SL ước tính"}
                        </th>
                        <th className="px-4 py-2.5 text-right">
                          {isEn ? "Return μ" : "Lợi suất μ"}
                        </th>
                        <th className="px-4 py-2.5 text-right">
                          {isEn ? "Volatility σ" : "Biến động σ"}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-soft tabular-nums">
                      {res.assumptions.map((a, idx) => (
                        <tr key={a.symbol || idx}>
                          <td className="px-4 py-2.5">
                            <p className="font-technical font-semibold text-ink-primary">
                              {a.symbol}
                            </p>
                            {a.name && (
                              <p className="text-[11px] text-ink-muted">
                                {a.name}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium text-ink-primary">
                            {Number(a.weight_pct ?? 0).toFixed(1)}%
                          </td>
                          <td className="px-4 py-2.5 text-right text-ink-secondary">
                            {a.allocated_initial_amount != null
                              ? formatMoney(a.allocated_initial_amount, currency)
                              : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-right font-technical text-ink-primary">
                            {a.estimated_units != null
                              ? `${Number(a.estimated_units).toLocaleString(
                                  isEn ? "en-US" : "vi-VN",
                                  { maximumFractionDigits: 2 },
                                )} ${a.unit || ""}`
                              : "—"}
                          </td>
                          <td
                            className={[
                              "px-4 py-2.5 text-right font-medium",
                              Number(a.expected_return_annual_pct ?? 0) >= 0
                                ? "text-income"
                                : "text-expense",
                            ].join(" ")}
                          >
                            {a.expected_return_annual_pct != null
                              ? `${Number(a.expected_return_annual_pct) > 0 ? "+" : ""}${Number(a.expected_return_annual_pct).toFixed(1)}%`
                              : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-right text-ink-muted">
                            {a.volatility_annual_pct != null
                              ? `${Number(a.volatility_annual_pct).toFixed(1)}%`
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* 4. Historical Backtest & Milestone Progress */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {res.backtest && (() => {
                const btReturn = Number(res.backtest.total_return_pct ?? 0);
                const btCagr = Number(res.backtest.cagr_pct ?? 0);
                const btDd = Math.abs(Number(res.backtest.max_drawdown_pct ?? 0));
                const btFinal = Number(res.backtest.final_value ?? 0);
                const btCap = Number(res.backtest.contributed_capital ?? 0);
                return (
                  <Card padding="md" tint="raised" className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink-primary">
                        {isEn
                          ? `Historical Backtest (${res.backtest.months_tested}M)`
                          : `Đối chứng Backtest (${res.backtest.months_tested} tháng)`}
                      </h3>
                      <span className="font-technical text-[11px] text-ink-muted">
                        {res.backtest.start_date} → {res.backtest.end_date}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-ink-muted">
                          {isEn ? "Contributed" : "Tổng vốn góp"}
                        </span>
                        <p className="font-semibold text-ink-primary tabular-nums">
                          {formatMoney(res.backtest.contributed_capital, currency)}
                        </p>
                      </div>
                      <div>
                        <span className="text-ink-muted">
                          {isEn ? "Ending value" : "Giá trị cuối kỳ"}
                        </span>
                        <p
                          className={[
                            "font-semibold tabular-nums",
                            btFinal >= btCap ? "text-income" : "text-expense",
                          ].join(" ")}
                        >
                          {formatMoney(res.backtest.final_value, currency)}
                        </p>
                      </div>
                      <div>
                        <span className="text-ink-muted">
                          {isEn ? "Actual return" : "Lợi nhuận thực tế"}
                        </span>
                        <p
                          className={[
                            "font-semibold tabular-nums",
                            btReturn >= 0 ? "text-income" : "text-expense",
                          ].join(" ")}
                        >
                          {btReturn > 0 ? "+" : ""}
                          {btReturn.toFixed(1)}% ({btCagr > 0 ? "+" : ""}
                          {btCagr.toFixed(1)}%{isEn ? "/yr" : "/năm"})
                        </p>
                      </div>
                      <div>
                        <span className="text-ink-muted">
                          {isEn ? "Max drawdown" : "Sụt giảm tối đa"}
                        </span>
                        <p className="font-semibold text-expense tabular-nums">
                          {btDd > 0 ? `−${btDd.toFixed(1)}%` : "0.0%"}
                        </p>
                      </div>
                    </div>
                  </Card>
                );
              })()}

              {res.milestone && (
                <Card padding="md" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink-primary">
                      {isEn
                        ? "Target Net Worth Milestone"
                        : "Tiến độ chạm mốc Net Worth"}
                    </h3>
                    <Badge
                      variant={
                        res.milestone.strategy_p50_date ? "income" : "warning"
                      }
                      size="sm"
                    >
                      {res.milestone.months_saved != null
                        ? isEn
                          ? `${res.milestone.months_saved} mos faster`
                          : `Sớm hơn ${res.milestone.months_saved} tháng`
                        : res.milestone.strategy_p50_date
                          ? res.milestone.strategy_p50_date
                          : isEn
                            ? "Not reached"
                            : "Chưa chạm mốc"}
                    </Badge>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="text-ink-muted">
                        P50: {formatMoney(res.final_p50, currency)}
                      </span>
                      <span className="font-semibold text-ink-primary">
                        {formatMoney(targetNetWorth || "0", currency)}
                      </span>
                    </div>
                    <ProgressBar value={milestonePct} />
                  </div>
                  <p className="text-[11px] text-ink-muted">
                    {res.milestone.strategy_p50_date
                      ? isEn
                        ? `Estimated P50 completion date: ${res.milestone.strategy_p50_date}.`
                        : `Ngày dự kiến chạm mốc (kịch bản trung vị P50): ${res.milestone.strategy_p50_date}.`
                      : isEn
                        ? "Increase monthly DCA or horizon to reach your target."
                        : "Tăng mức góp hàng tháng (DCA) hoặc kéo dài thời gian đầu tư để đạt mốc mục tiêu."}
                  </p>
                </Card>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
