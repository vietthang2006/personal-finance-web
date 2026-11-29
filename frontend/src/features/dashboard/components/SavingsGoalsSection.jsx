import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

const targetIcon = (
  <svg
    className="size-3 shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="8" cy="8" r="5.75" />
    <circle cx="8" cy="8" r="2.25" />
  </svg>
);

const doneIcon = (
  <svg
    className="size-3 shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3.5 8.5l3 3 6-6.5" />
  </svg>
);

function GoalsSkeleton() {
  return (
    <div className="divide-y divide-border px-5 py-2" aria-busy="true" aria-label="Đang tải mục tiêu tiết kiệm">
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="space-y-2 py-3.5">
          <div className="flex justify-between gap-2">
            <div className="h-3.5 w-36 animate-pulse rounded bg-surface-hover" />
            <div className="h-3.5 w-14 animate-pulse rounded bg-surface-hover" />
          </div>
          <div className="h-3 w-44 animate-pulse rounded bg-surface-hover" />
          <div className="h-1.5 w-full animate-pulse rounded-full bg-surface-hover" />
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
      title="Mục tiêu tiết kiệm"
      subtitle="Tiến độ tích lũy và thời hạn hoàn thành"
      actionLabel="Xem mục tiêu"
      actionTo="/goals"
    >
      {isLoading ? (
        <GoalsSkeleton />
      ) : isError ? (
        <SectionErrorBlock message={errorMessage} onRetry={onRetry} />
      ) : visibleGoals.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-9 text-center">
          <p className="text-sm font-medium text-ink-primary">
            Chưa có mục tiêu tiết kiệm đang theo dõi
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-secondary">
            Đặt mục tiêu cụ thể với số tiền đích và hạn hoàn thành để theo dõi tiến độ trích quỹ hàng tháng.
          </p>
          <Link
            to="/goals"
            className="mt-4 inline-flex h-8 items-center justify-center rounded-lg border border-brand bg-brand px-3 text-xs font-medium text-white transition-colors hover:border-brand-hover hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Tạo mục tiêu tiết kiệm
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-border px-5">
          {visibleGoals.map((goal) => {
            const pct = Number(goal.progress_percent ?? 0);
            const clamped = Math.min(100, Math.max(0, pct));
            const isAchieved = goal.status === "achieved";

            return (
              <li key={goal.id} className="py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <p className="truncate text-sm font-medium text-ink-primary">
                      {goal.name}
                    </p>
                    <span
                      className={[
                        "inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium",
                        isAchieved
                          ? "border-income-border bg-income-soft text-income"
                          : "border-brand-border bg-brand-soft text-brand",
                      ].join(" ")}
                    >
                      {isAchieved ? doneIcon : targetIcon}
                      <span>{isAchieved ? "Đã hoàn thành" : "Đang tích lũy"}</span>
                    </span>
                  </div>

                  <span
                    className={[
                      "text-xs font-semibold tabular-nums",
                      isAchieved ? "text-income" : "text-brand",
                    ].join(" ")}
                  >
                    {pct.toFixed(1)}%
                  </span>
                </div>

                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 text-xs text-ink-secondary tabular-nums">
                  <span>
                    <strong className="font-semibold text-ink-primary">
                      {formatMoney(goal.current_amount, currency)}
                    </strong>{" "}
                    / {formatMoney(goal.target_amount, currency)}
                  </span>

                  <span className="text-ink-muted">
                    {goal.deadline
                      ? `Hạn ${formatDate(goal.deadline)}`
                      : "Không giới hạn ngày"}
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label={`Tiến độ mục tiêu ${goal.name}`}
                  aria-valuenow={Math.round(pct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-active"
                >
                  <div
                    className={[
                      "h-full rounded-full transition-all",
                      isAchieved ? "bg-income" : "bg-brand",
                    ].join(" ")}
                    style={{ width: `${clamped}%` }}
                  />
                </div>

                {!isAchieved && goal.monthly_needed != null ? (
                  <p className="mt-1.5 text-[11px] text-ink-muted tabular-nums">
                    Cần góp trung bình {formatMoney(goal.monthly_needed, currency)}/tháng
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
