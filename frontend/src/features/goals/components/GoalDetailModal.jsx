import { ArrowUpRight, Check, Target, X } from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Modal,
  Spinner,
} from "@/shared/components";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { goalErrorMessage } from "../errorMessages";
import { useGoal } from "../hooks";

export default function GoalDetailModal({
  goalId,
  currency = "VND",
  onClose,
}) {
  const {
    data: goal,
    isLoading,
    isError,
    error,
    refetch,
  } = useGoal(goalId, Boolean(goalId));

  if (!goalId) return null;

  return (
    <Modal
      title={goal ? `Chi tiết mục tiêu — ${goal.name}` : "Chi tiết mục tiêu"}
      subtitle={goal?.description || undefined}
      titleId="goal-detail-title"
      size="lg"
      onClose={onClose}
    >
      {isLoading && <Spinner label="Đang tải chi tiết mục tiêu…" />}

      {isError && (
        <ErrorState
          message={goalErrorMessage(error)}
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && goal && (
        <div className="space-y-5">
          {/* Tóm tắt chỉ số pastel */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-kpi-mint px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">Đã tích lũy</p>
              <p className="mt-1 text-base font-semibold text-income tabular-nums">
                {formatMoney(goal.current_amount, currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-kpi-lavender px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">Mục tiêu</p>
              <p className="mt-1 text-base font-semibold text-ink-primary tabular-nums">
                {formatMoney(goal.target_amount, currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-kpi-violet px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">Tiến độ</p>
              <p className="mt-1 text-base font-semibold text-brand-700 tabular-nums">
                {Number(goal.progress_percent).toFixed(1)}%
              </p>
            </div>
            <div className="rounded-2xl bg-surface px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">Trạng thái</p>
              <div className="mt-1.5">
                {goal.status === "achieved" ? (
                  <Badge variant="income" icon={<Check strokeWidth={2.2} />}>
                    Hoàn thành
                  </Badge>
                ) : goal.status === "cancelled" ? (
                  <Badge variant="neutral" icon={<X strokeWidth={2} />}>
                    Đã hủy
                  </Badge>
                ) : (
                  <Badge variant="brand" icon={<Target strokeWidth={1.85} />}>
                    Đang tích lũy
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {goal.deadline && (
            <p className="rounded-2xl bg-surface px-4 py-3 text-xs text-ink-secondary tabular-nums">
              Hạn chót: <strong className="text-ink-primary">{formatDate(goal.deadline)}</strong>
              {goal.monthly_needed != null && (
                <>
                  {" · "}
                  Mức tích lũy khuyến nghị mỗi tháng:{" "}
                  <strong className="text-ink-primary">
                    {formatMoney(goal.monthly_needed, currency)}
                  </strong>
                </>
              )}
            </p>
          )}

          {/* Lịch sử đóng góp dạng timeline dọc */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-ink-primary">
              Lịch sử đóng góp ({goal.contributions?.length ?? 0} lần)
            </h3>

            {!goal.contributions || goal.contributions.length === 0 ? (
              <EmptyState text="Chưa có giao dịch đóng góp nào cho mục tiêu này." />
            ) : (
              <ol className="relative space-y-3 pl-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-brand-100">
                {goal.contributions.map((c) => (
                  <li key={c.id} className="relative">
                    <span
                      className="absolute -left-6 top-3.5 flex size-6 items-center justify-center rounded-full bg-income-bg text-income ring-4 ring-shell"
                      aria-hidden="true"
                    >
                      <ArrowUpRight className="size-3.5" strokeWidth={2} />
                    </span>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-income tabular-nums">
                          +{formatMoney(c.amount, currency)}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                          {formatDateTime(c.contributed_at)}
                        </p>
                      </div>

                      <span className="rounded-full bg-shell px-3 py-1 font-mono text-xs text-ink-muted">
                        #{String(c.transaction_id).slice(0, 8)}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      <div className="mt-5 flex justify-end border-t border-border-soft pt-4">
        <Button variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </Modal>
  );
}
