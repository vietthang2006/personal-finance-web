import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Calculator, RotateCcw } from "lucide-react";
import { RadialGauge } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";

const DEFAULTS = {
  income: 28_000_000,
  essential: 13_000_000,
  flexible: 6_000_000,
  goalTarget: 60_000_000,
};

function sanitizeAmount(raw, max = 500_000_000) {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(max, Math.round(num));
}

/**
 * Interactive 30-second Money Playground — strictly frontend-only local component state.
 * Never persists to localStorage, user profile, or backend API.
 */
export default function MoneyPlaygroundSection() {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const [income, setIncome] = useState(DEFAULTS.income);
  const [essential, setEssential] = useState(DEFAULTS.essential);
  const [flexible, setFlexible] = useState(DEFAULTS.flexible);
  const [goalTarget, setGoalTarget] = useState(DEFAULTS.goalTarget);

  const totalExpenses = essential + flexible;
  const cashRemaining = income - totalExpenses;
  const savingsRate =
    income > 0 ? Math.max(-100, Math.min(100, (cashRemaining / income) * 100)) : 0;

  const essentialPct = income > 0 ? Math.min(100, (essential / income) * 100) : 0;
  const flexiblePct =
    income > 0 ? Math.min(Math.max(0, 100 - essentialPct), (flexible / income) * 100) : 0;
  const savingPct =
    income > 0 && cashRemaining > 0
      ? Math.max(0, 100 - essentialPct - flexiblePct)
      : 0;

  const monthsToGoal =
    goalTarget > 0 && cashRemaining > 0
      ? Math.ceil(goalTarget / cashRemaining)
      : null;

  // Simulated 6-month progress toward the goal
  const sixMonthProgressPct =
    goalTarget > 0 && cashRemaining > 0
      ? Math.min(100, ((cashRemaining * 6) / goalTarget) * 100)
      : 0;

  function handleReset() {
    setIncome(DEFAULTS.income);
    setEssential(DEFAULTS.essential);
    setFlexible(DEFAULTS.flexible);
    setGoalTarget(DEFAULTS.goalTarget);
  }

  return (
    <section
      id="playground"
      className="border-b border-border bg-surface-1 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-soft px-3.5 py-1 text-xs font-semibold text-brand-700">
            <Calculator className="size-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
            <span>
              {isEn
                ? "Simulation — No data saved"
                : "Mô phỏng — không lưu dữ liệu"}
            </span>
          </div>

          <h2 className="font-editorial mt-4 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl lg:whitespace-nowrap lg:text-[36px]">
            {isEn
              ? "Plan your monthly cashflow in 30 seconds"
              : "Thử lập kế hoạch tài chính trong 30 giây"}
          </h2>

          <p className="mx-auto mt-3 max-w-4xl text-sm leading-relaxed text-ink-secondary sm:text-[15px] lg:whitespace-nowrap">
            {isEn
              ? "Adjust the sample numbers below to see how your monthly income splits across essentials, flexible spending, and your savings goal."
              : "Điều chỉnh các con số mẫu bên dưới để xem trực quan dòng tiền còn lại, tỷ lệ tiết kiệm và tiến độ chạm mục tiêu."}
          </p>
        </div>

        <div className="mt-10 overflow-hidden rounded-[20px] border border-border bg-surface-1 shadow-card">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left: Interactive Inputs & Sliders */}
            <div className="space-y-6 border-b border-border p-6 sm:p-8 lg:col-span-7 lg:border-b-0 lg:border-r">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-ink-primary">
                  {isEn ? "Monthly sample inputs (VND)" : "Thông số mẫu hàng tháng (VND)"}
                </h3>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
                >
                  <RotateCcw className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{isEn ? "Reset" : "Đặt lại"}</span>
                </button>
              </div>

              <div className="space-y-5">
                {[
                  {
                    id: "pg-income",
                    label: isEn ? "Monthly income" : "Thu nhập hàng tháng",
                    value: income,
                    setValue: setIncome,
                    min: 0,
                    max: 150_000_000,
                    step: 1_000_000,
                    colorClass: "text-income",
                  },
                  {
                    id: "pg-essential",
                    label: isEn ? "Essential expenses (housing, food, bills)" : "Chi phí thiết yếu (nhà ở, ăn uống, hóa đơn)",
                    value: essential,
                    setValue: setEssential,
                    min: 0,
                    max: 100_000_000,
                    step: 500_000,
                    colorClass: "text-ink-primary",
                  },
                  {
                    id: "pg-flexible",
                    label: isEn ? "Flexible spending (dining, shopping, travel)" : "Chi phí linh hoạt (giải trí, mua sắm, du lịch)",
                    value: flexible,
                    setValue: setFlexible,
                    min: 0,
                    max: 80_000_000,
                    step: 500_000,
                    colorClass: "text-expense",
                  },
                  {
                    id: "pg-goal",
                    label: isEn ? "Savings goal target" : "Mục tiêu tiết kiệm",
                    value: goalTarget,
                    setValue: setGoalTarget,
                    min: 0,
                    max: 300_000_000,
                    step: 5_000_000,
                    colorClass: "text-brand-700",
                  },
                ].map((field) => (
                  <div key={field.id} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor={field.id}
                        className="text-xs font-medium text-ink-secondary"
                      >
                        {field.label}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id={field.id}
                          type="number"
                          min={0}
                          max={500_000_000}
                          step={field.step}
                          value={field.value}
                          onChange={(e) => field.setValue(sanitizeAmount(e.target.value))}
                          className={`h-8 w-36 rounded-[8px] border border-border bg-surface-2 px-2.5 text-right font-mono text-xs font-semibold tabular-nums focus:border-border-focus focus:bg-surface-1 focus:outline-none ${field.colorClass}`}
                        />
                      </div>
                    </div>
                    <input
                      type="range"
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={Math.min(field.max, field.value)}
                      aria-label={field.label}
                      onChange={(e) => field.setValue(sanitizeAmount(e.target.value))}
                      className="w-full cursor-pointer accent-[#278A70]"
                    />
                  </div>
                ))}
              </div>

              {/* Income allocation chart */}
              <div className="space-y-2.5 border-t border-border-soft pt-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink-primary">
                    {isEn ? "Income allocation" : "Phân bổ thu nhập"}
                  </span>
                  <span className="text-ink-muted tabular-nums">
                    {formatMoney(income, "VND")}
                  </span>
                </div>

                <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-3">
                  {essentialPct > 0 && (
                    <div
                      className="h-full bg-[#6F9FCE] transition-[width] duration-300"
                      style={{ width: `${essentialPct}%` }}
                      title={isEn ? "Essential" : "Thiết yếu"}
                    />
                  )}
                  {flexiblePct > 0 && (
                    <div
                      className="h-full bg-[#D77F79] transition-[width] duration-300"
                      style={{ width: `${flexiblePct}%` }}
                      title={isEn ? "Flexible" : "Linh hoạt"}
                    />
                  )}
                  {savingPct > 0 && (
                    <div
                      className="h-full bg-[#278A70] transition-[width] duration-300"
                      style={{ width: `${savingPct}%` }}
                      title={isEn ? "Remaining / Savings" : "Tiết kiệm"}
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-secondary tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-[#6F9FCE]" />
                    <span>
                      {isEn ? "Essential" : "Thiết yếu"}: {essentialPct.toFixed(0)}%
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-[#D77F79]" />
                    <span>
                      {isEn ? "Flexible" : "Linh hoạt"}: {flexiblePct.toFixed(0)}%
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-[#278A70]" />
                    <span>
                      {isEn ? "Savings" : "Tiết kiệm"}: {savingPct.toFixed(0)}%
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Live Simulation Output */}
            <div className="flex flex-col justify-between gap-6 bg-surface-2/70 p-6 sm:p-8 lg:col-span-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[12px] border border-border bg-surface-1 p-4">
                  <p className="text-xs font-medium text-ink-muted">
                    {isEn ? "Cash remaining / mo" : "Tiền còn lại / tháng"}
                  </p>
                  <p
                    className={[
                      "mt-1.5 text-lg font-bold tabular-nums sm:text-xl",
                      cashRemaining < 0 ? "text-expense" : "text-income",
                    ].join(" ")}
                  >
                    {cashRemaining > 0 ? "+" : ""}
                    {formatMoney(cashRemaining, "VND")}
                  </p>
                </div>

                <div className="rounded-[12px] border border-border bg-surface-1 p-4">
                  <p className="text-xs font-medium text-ink-muted">
                    {isEn ? "Savings rate" : "Tỷ lệ tiết kiệm"}
                  </p>
                  <p
                    className={[
                      "mt-1.5 text-lg font-bold tabular-nums sm:text-xl",
                      savingsRate < 0
                        ? "text-expense"
                        : savingsRate >= 20
                          ? "text-brand-700"
                          : "text-ink-primary",
                    ].join(" ")}
                  >
                    {income > 0 ? `${savingsRate.toFixed(1)}%` : "—"}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center rounded-[14px] border border-border bg-surface-1 p-5 text-center">
                <RadialGauge
                  value={sixMonthProgressPct}
                  label={isEn ? "in 6 mo" : "sau 6 tháng"}
                  status={
                    cashRemaining <= 0
                      ? "neutral"
                      : sixMonthProgressPct >= 100
                        ? "income"
                        : "brand"
                  }
                  size={132}
                />

                <div className="mt-3 space-y-1">
                  <p className="text-xs font-medium text-ink-muted">
                    {isEn ? "Estimated time to goal" : "Thời gian dự kiến đạt mục tiêu"}
                  </p>
                  <p className="text-base font-bold text-ink-primary tabular-nums">
                    {goalTarget === 0
                      ? isEn
                        ? "Enter a goal target"
                        : "Nhập số tiền mục tiêu"
                      : monthsToGoal !== null
                        ? isEn
                          ? `~${monthsToGoal} month(s)`
                          : `Khoảng ${monthsToGoal} tháng`
                        : isEn
                          ? "Expenses exceed income"
                          : "Chi tiêu đang vượt thu nhập"}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <Link
                  to="/register"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-brand px-5 text-sm font-semibold text-[var(--color-brand-ink)] transition-colors hover:bg-brand-hover"
                >
                  <span>
                    {isEn
                      ? "Create account to manage your finances"
                      : "Tạo tài khoản để quản lý tài chính của bạn"}
                  </span>
                  <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
                </Link>
                <p className="text-center text-[11px] text-ink-muted">
                  {isEn
                    ? "Illustrative calculation only. Not financial or investment advice."
                    : "Chỉ mang tính chất minh họa. Không phải tư vấn đầu tư hay khuyến nghị tài chính."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
