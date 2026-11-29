import {
  Button,
  EmptyState,
  ErrorState,
  Modal,
  Spinner,
} from "@/shared/components";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { GOAL_STATUS_MAP } from "../constants";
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

  const statusInfo = goal
    ? GOAL_STATUS_MAP[goal.status] ?? {
        label: goal.status,
        badgeClass: "border-border bg-surface-subtle text-ink-secondary",
      }
    : null;

  return (
    <Modal
      title={goal ? `Chi tiết mục tiêu — ${goal.name}` : "Chi tiết mục tiêu"}
      subtitle={goal?.description || undefined}
      titleId="goal-detail-title"
      size="lg"
      onClose={onClose}
    >
      {isLoading && <Spinner label="Đang tải chi tiết mục tiêu..." />}

      {isError && (
        <ErrorState
          message={goalErrorMessage(error)}
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && goal && (
        <div className="space-y-5">
          {/* Tóm tắt chỉ số */}
          <div className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-4 py-3">
              <p className="text-xs text-ink-secondary">Đã tích lũy</p>
              <p className="mt-1 text-base font-semibold text-income tabular-nums">
                {formatMoney(goal.current_amount, currency)}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-ink-secondary">Mục tiêu</p>
              <p className="mt-1 text-base font-semibold text-ink-primary tabular-nums">
                {formatMoney(goal.target_amount, currency)}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-ink-secondary">Tiến độ</p>
              <p className="mt-1 text-base font-semibold text-brand tabular-nums">
                {Number(goal.progress_percent).toFixed(1)}%
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-ink-secondary">Trạng thái</p>
              <div className="mt-1">
                {statusInfo && (
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusInfo.badgeClass}`}
                  >
                    {statusInfo.label}
                  </span>
                )}
              </div>
            </div>
          </div>

          {goal.deadline && (
            <p className="text-xs text-ink-secondary tabular-nums">
              Hạn chót: <strong>{formatDate(goal.deadline)}</strong>
              {goal.monthly_needed != null && (
                <>
                  {" "}
                  • Mức tích lũy khuyến nghị mỗi tháng:{" "}
                  <strong className="text-ink-primary">
                    {formatMoney(goal.monthly_needed, currency)}
                  </strong>
                </>
              )}
            </p>
          )}

          {/* Bảng lịch sử các lần góp quỹ */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase text-ink-secondary">
              Lịch sử đóng góp ({goal.contributions?.length ?? 0} lần)
            </h3>

            {!goal.contributions || goal.contributions.length === 0 ? (
              <EmptyState text="Chưa có giao dịch đóng góp nào cho mục tiêu này." />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-surface-subtle text-[11px] font-medium tracking-wider uppercase text-ink-secondary">
                    <tr>
                      <th className="px-4 py-2.5">Thời gian</th>
                      <th className="px-4 py-2.5">Mã giao dịch trích quỹ</th>
                      <th className="px-4 py-2.5 text-right">Số tiền góp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {goal.contributions.map((c) => (
                      <tr
                        key={c.id}
                        className="transition-colors hover:bg-surface-hover/50"
                      >
                        <td className="whitespace-nowrap px-4 py-2.5 text-ink-secondary tabular-nums">
                          {formatDateTime(c.contributed_at)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-ink-muted">
                          {String(c.transaction_id).slice(0, 8)}…
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-income tabular-nums">
                          +{formatMoney(c.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </Modal>
  );
}
