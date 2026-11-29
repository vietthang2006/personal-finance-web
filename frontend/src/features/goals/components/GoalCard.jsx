import { Button } from "@/shared/components";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { GOAL_STATUS_MAP } from "../constants";

export default function GoalCard({
  goal,
  currency = "VND",
  onContribute,
  onViewDetail,
  onEdit,
  onCancel,
}) {
  const statusInfo = GOAL_STATUS_MAP[goal.status] ?? {
    label: goal.status,
    badgeClass: "border-border bg-surface-subtle text-ink-secondary",
  };

  const pct = Number(goal.progress_percent ?? 0);
  const clamped = Math.min(100, Math.max(0, pct));
  const isActive = goal.status === "active";
  const isAchieved = goal.status === "achieved";

  return (
    <article
      className={[
        "flex flex-col justify-between rounded-xl border border-border bg-surface p-5 transition-colors hover:border-border-strong",
        goal.status === "cancelled" ? "opacity-75" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusInfo.badgeClass}`}
            >
              {statusInfo.label}
            </span>
            <h3 className="mt-2.5 truncate text-base font-semibold tracking-tight text-ink-primary">
              {goal.name}
            </h3>
            {goal.description && (
              <p className="mt-0.5 line-clamp-2 text-xs text-ink-secondary">
                {goal.description}
              </p>
            )}
          </div>

          <span
            className={[
              "shrink-0 text-sm font-semibold tabular-nums",
              isAchieved ? "text-income" : "text-brand",
            ].join(" ")}
          >
            {pct.toFixed(1)}%
          </span>
        </div>

        {/* Tiến độ F7 từ backend */}
        <div className="mt-4 space-y-2">
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-hover">
            <div
              className={[
                "h-full rounded-full transition-all",
                isAchieved ? "bg-income" : "bg-brand",
              ].join(" ")}
              style={{ width: `${clamped}%` }}
            />
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-ink-secondary">Đã tích lũy / Mục tiêu</p>
              <p className="mt-0.5 text-lg font-semibold tracking-tight text-ink-primary tabular-nums">
                {formatMoney(goal.current_amount, currency)}{" "}
                <span className="text-xs font-normal text-ink-secondary">
                  / {formatMoney(goal.target_amount, currency)}
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs">
            <div>
              <span className="text-ink-secondary">Còn thiếu</span>
              <p className="mt-0.5 font-medium text-ink-primary tabular-nums">
                {formatMoney(goal.remaining, currency)}
              </p>
            </div>

            <div>
              <span className="text-ink-secondary">
                {goal.monthly_needed != null ? "Cần góp / tháng" : "Hạn chót"}
              </span>
              <p className="mt-0.5 font-medium text-ink-primary tabular-nums">
                {goal.monthly_needed != null
                  ? formatMoney(goal.monthly_needed, currency)
                  : goal.deadline
                    ? formatDate(goal.deadline)
                    : "Không giới hạn"}
              </p>
            </div>
          </div>

          {goal.deadline && goal.monthly_needed != null && (
            <p className="text-xs text-ink-muted tabular-nums">
              Hạn chót dự kiến: {formatDate(goal.deadline)}
            </p>
          )}
          {isAchieved && goal.achieved_at && (
            <p className="text-xs font-medium text-income tabular-nums">
              Hoàn thành ngày {formatDate(goal.achieved_at)}
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-border pt-3.5">
        {isActive && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => onContribute(goal)}
          >
            + Góp tiền
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onViewDetail(goal)}
        >
          Lịch sử
        </Button>
        {isActive && (
          <>
            <Button variant="secondary" size="sm" onClick={() => onEdit(goal)}>
              Sửa
            </Button>
            <Button
              variant="danger-subtle"
              size="sm"
              className="ml-auto"
              onClick={() => onCancel(goal)}
            >
              Hủy
            </Button>
          </>
        )}
      </div>
    </article>
  );
}
