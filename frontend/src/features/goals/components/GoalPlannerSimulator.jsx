import { useMemo, useState } from "react";
import { Calculator, RotateCcw } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { decimalToCents } from "@/shared/lib/decimalMath";
import { formatMoney } from "@/shared/lib/formatMoney";

function addMonthsLabel(monthsToAdd, isEn) {
  if (!Number.isFinite(monthsToAdd) || monthsToAdd <= 0 || monthsToAdd > 600) {
    return null;
  }
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + monthsToAdd, 1);
  const mm = String(target.getMonth() + 1).padStart(2, "0");
  const yyyy = target.getFullYear();
  return isEn ? `${mm}/${yyyy}` : `Tháng ${mm}/${yyyy}`;
}

/**
 * Frontend-only Goal Planner mini-simulator.
 * Computes estimated months & completion date safely using BigInt cents.
 * Never persists to backend or calls contribution API.
 */
export default function GoalPlannerSimulator({
  goal,
  originalCurrency = "VND",
  formatConverted,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const remainingCents = decimalToCents(goal?.remaining) ?? 0n;
  const recommendedCents =
    goal?.monthly_needed != null ? decimalToCents(goal.monthly_needed) : null;

  const defaultMonthlyVnd = useMemo(() => {
    if (recommendedCents && recommendedCents > 0n) {
      return Number(recommendedCents / 100n);
    }
    if (remainingCents > 0n) {
      return Math.max(500_000, Math.round(Number(remainingCents / 100n) / 12 / 100_000) * 100_000);
    }
    return 1_000_000;
  }, [recommendedCents, remainingCents]);

  const [monthlyInput, setMonthlyInput] = useState(defaultMonthlyVnd);

  if (!goal || goal.status !== "active" || remainingCents <= 0n) {
    return null;
  }

  const sanitizedMonthly =
    Number.isFinite(Number(monthlyInput)) && Number(monthlyInput) > 0
      ? Math.round(Number(monthlyInput))
      : 0;
  const monthlyCents = BigInt(sanitizedMonthly) * 100n;

  // BigInt ceiling division: ceil(remainingCents / monthlyCents)
  const simMonths =
    monthlyCents > 0n
      ? Number((remainingCents + monthlyCents - 1n) / monthlyCents)
      : null;

  const baselineMonths =
    recommendedCents && recommendedCents > 0n
      ? Number((remainingCents + recommendedCents - 1n) / recommendedCents)
      : null;

  const deltaMonths =
    simMonths !== null && baselineMonths !== null
      ? baselineMonths - simMonths
      : null;

  const estDateLabel = simMonths !== null ? addMonthsLabel(simMonths, isEn) : null;
  const sliderMax = Math.max(
    10_000_000,
    Math.min(200_000_000, Number(remainingCents / 100n))
  );

  return (
    <div className="space-y-3.5 rounded-[14px] border border-brand-border bg-brand-soft/45 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-brand-700">
          <Calculator className="size-3.5" strokeWidth={2} aria-hidden="true" />
          <span>{isEn ? "Contribution Simulator" : "Thử kịch bản đóng góp"}</span>
        </div>
        <span className="rounded-full border border-brand-border bg-surface-1 px-2.5 py-0.5 text-[10px] font-semibold text-ink-secondary">
          {isEn ? "Simulation — does not modify goal" : "Mô phỏng — không thay đổi mục tiêu thật"}
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label htmlFor="goal-sim-monthly" className="font-medium text-ink-secondary">
            {isEn
              ? `Planned monthly contribution (${originalCurrency})`
              : `Số tiền dự kiến góp mỗi tháng (${originalCurrency})`}
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="goal-sim-monthly"
              type="number"
              min={0}
              max={500_000_000}
              step={100_000}
              value={monthlyInput}
              onChange={(e) => {
                const n = Number(e.target.value);
                setMonthlyInput(Number.isFinite(n) && n >= 0 ? n : 0);
              }}
              className="h-8 w-32 rounded-[8px] border border-border bg-surface-1 px-2.5 text-right font-mono text-xs font-semibold text-ink-primary tabular-nums focus:border-border-focus focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setMonthlyInput(defaultMonthlyVnd)}
              title={isEn ? "Reset" : "Đặt lại"}
              aria-label={isEn ? "Reset simulator" : "Đặt lại mô phỏng"}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface-1 text-ink-muted hover:text-ink-primary"
            >
              <RotateCcw className="size-3.5" strokeWidth={2} />
            </button>
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={sliderMax}
          step={100_000}
          value={Math.min(sliderMax, sanitizedMonthly)}
          aria-label={isEn ? "Simulated monthly contribution" : "Mức góp mô phỏng hàng tháng"}
          onChange={(e) => setMonthlyInput(Number(e.target.value))}
          className="w-full cursor-pointer accent-[#278A70]"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-[10px] border border-border bg-surface-1 px-3 py-2.5">
          <p className="text-[11px] text-ink-muted">
            {isEn ? "Estimated time" : "Thời gian ước tính"}
          </p>
          <p className="mt-1 text-sm font-bold text-ink-primary tabular-nums">
            {simMonths !== null
              ? isEn
                ? `${simMonths} month(s)`
                : `${simMonths} tháng`
              : isEn
                ? "Enter amount > 0"
                : "Nhập số tiền > 0"}
          </p>
          {estDateLabel && (
            <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
              ≈ {estDateLabel}
            </p>
          )}
        </div>

        <div className="rounded-[10px] border border-border bg-surface-1 px-3 py-2.5">
          <p className="text-[11px] text-ink-muted">
            {isEn ? "Compared to target pace" : "So với mức khuyến nghị"}
          </p>
          {recommendedCents && recommendedCents > 0n && deltaMonths !== null ? (
            <>
              <p
                className={[
                  "mt-1 text-sm font-bold tabular-nums",
                  deltaMonths > 0
                    ? "text-income"
                    : deltaMonths < 0
                      ? "text-warning"
                      : "text-ink-primary",
                ].join(" ")}
              >
                {deltaMonths > 0
                  ? isEn
                    ? `${deltaMonths} mo faster`
                    : `Nhanh hơn ${deltaMonths} tháng`
                  : deltaMonths < 0
                    ? isEn
                      ? `${Math.abs(deltaMonths)} mo slower`
                      : `Chậm hơn ${Math.abs(deltaMonths)} tháng`
                    : isEn
                      ? "Right on schedule"
                      : "Đúng tiến độ"}
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {isEn ? "Target:" : "Khuyến nghị:"} {formatConverted(goal.monthly_needed)}
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs text-ink-secondary">
              {isEn
                ? `Remaining: ${formatMoney(goal.remaining, originalCurrency)}`
                : `Còn thiếu: ${formatMoney(goal.remaining, originalCurrency)}`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
