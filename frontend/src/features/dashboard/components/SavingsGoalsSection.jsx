import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import { Check, Target } from "lucide-react";
import { Avatar, Badge, ProgressBar } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import {
  BASE_ENTITY_CURRENCY,
  convertAmountDecimal,
  useEntityFxRate,
} from "@/shared/lib/fxConversion";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

function GoalsSkeleton() {
  return (
    <div
      className="space-y-3 px-6 pb-6 pt-2"
      aria-busy="true"
      aria-label="Đang tải mục tiêu tiết kiệm"
    >
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="space-y-2.5 rounded-none border border-border-soft bg-surface/60 p-4">
          <div className="flex justify-between gap-2">
            <div className="h-4 w-36 rounded-none skeleton-shimmer" />
            <div className="h-4 w-12 rounded-none skeleton-shimmer" />
          </div>
          <div className="h-2 w-full rounded-none skeleton-shimmer" />
          <div className="h-3 w-44 rounded-none skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

const SavingsGoalsSection = memo(function SavingsGoalsSection({
  goals,
  currency = "VND",
  isLoading,
  isError,
  errorMessage,
  onRetry,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const { originalCurrency, needsConversion, rate } = useEntityFxRate(
    currency,
    BASE_ENTITY_CURRENCY
  );
  const canConvert = needsConversion && Boolean(rate);
  const formatConverted = (val) => {
    if (!canConvert) return formatMoney(val, originalCurrency);
    const converted = convertAmountDecimal(val, originalCurrency, currency, rate);
    return formatMoney(converted ?? val, converted !== null ? currency : originalCurrency);
  };

  const visibleGoals = useMemo(() => {
    const raw = Array.isArray(goals) ? goals : [];
    const activeOrAchieved = raw.filter(
      (g) => g.status === "active" || g.status === "achieved"
    );

    return activeOrAchieved
      .toSorted((a, b) => {
        if (a.status !== b.status) {
          return a.status === "active" ? -1 : 1;
        }
        if (a.deadline && b.deadline) {
          return a.deadline.localeCompare(b.deadline);
        }
        if (a.deadline) return -1;
        if (b.deadline) return 1;
        return Number(b.progress_percent ?? 0) - Number(a.progress_percent ?? 0);
      })
      .slice(0, 4);
  }, [goals]);

  return (
    <SectionCard
      title={isEn ? "Savings Goals" : "Mục tiêu tiết kiệm"}
      subtitle={isEn ? "Accumulation progress and deadlines" : "Tiến độ tích lũy và hạn hoàn thành"}
      actionLabel={isEn ? "View all" : "Xem tất cả"}
      actionTo="/goals"
      className="h-full"
    >
      {isLoading ? (
        <GoalsSkeleton />
      ) : isError ? (
        <SectionErrorBlock message={errorMessage} onRetry={onRetry} />
      ) : visibleGoals.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 pb-9 pt-4 text-center">
          <Avatar
            icon={<Target strokeWidth={1.75} />}
            tone="brand"
            size="lg"
            className="mb-3"
          />
          <p className="text-sm font-semibold text-ink-primary">
            {isEn ? "No savings goals yet" : "Chưa có mục tiêu tiết kiệm"}
          </p>
          <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-ink-secondary">
            {isEn
              ? "Set specific goals to track monthly contribution targets."
              : "Đặt mục tiêu cụ thể để theo dõi tiến độ trích quỹ hàng tháng."}
          </p>
          <Link
            to="/goals"
            className="mt-4 inline-flex h-9 items-center justify-center rounded-[10px] border border-[#2FE3AC]/35 bg-brand-gradient px-4 text-[13px] font-semibold text-white shadow-glow transition-[background-color,box-shadow] duration-200 hover:bg-brand-gradient-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
          >
            {isEn ? "Create goal" : "Tạo mục tiêu"}
          </Link>
        </div>
      ) : (
        <ul className="space-y-3 px-6 pb-6 pt-2">
          {visibleGoals.map((goal) => {
            const pct = Number(goal.progress_percent ?? 0);
            const isAchieved = goal.status === "achieved";

            return (
              <li
                key={goal.id}
                className="space-y-2.5 rounded-none border border-border-soft bg-surface/55 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <p className="truncate text-sm font-semibold text-ink-primary">
                      {goal.name}
                    </p>
                    {isAchieved && (
                      <Badge
                        variant="income"
                        icon={<Check strokeWidth={2.2} />}
                      >
                        {isEn ? "Achieved" : "Hoàn thành"}
                      </Badge>
                    )}
                  </div>

                  <span
                    className={[
                      "shrink-0 text-xs font-semibold tabular-nums",
                      isAchieved ? "text-income" : "text-brand-700",
                    ].join(" ")}
                  >
                    {pct.toFixed(1)}%
                  </span>
                </div>

                <ProgressBar
                  value={pct}
                  status={isAchieved ? "income" : "brand"}
                  ariaLabel={isEn ? `Goal progress ${goal.name}` : `Tiến độ mục tiêu ${goal.name}`}
                />

                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs tabular-nums">
                  <span className="text-ink-secondary">
                    <strong className="font-semibold text-ink-primary">
                      {canConvert ? "≈ " : ""}
                      {formatConverted(goal.current_amount)}
                    </strong>{" "}
                    / {formatConverted(goal.target_amount)}
                    {canConvert && (
                      <span className="ml-1.5 text-[11px] text-ink-muted">
                        ({formatMoney(goal.current_amount, originalCurrency)} /{" "}
                        {formatMoney(goal.target_amount, originalCurrency)})
                      </span>
                    )}
                  </span>

                  <span className="text-ink-muted">
                    {goal.deadline
                      ? isEn
                        ? `Due ${formatDate(goal.deadline)}`
                        : `Hạn ${formatDate(goal.deadline)}`
                      : isEn
                        ? "No deadline"
                        : "Không giới hạn ngày"}
                  </span>
                </div>

                {!isAchieved && goal.monthly_needed != null ? (
                  <p className="text-xs text-ink-muted tabular-nums">
                    {isEn ? "Monthly target:" : "Cần góp"}{" "}
                    {formatConverted(goal.monthly_needed)}/{isEn ? "mo" : "tháng"}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
});

export default SavingsGoalsSection;
