import { ArrowUpRight, Check, Target, X } from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Modal,
  Spinner,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import {
  BASE_ENTITY_CURRENCY,
  convertAmountDecimal,
  useEntityFxRate,
} from "@/shared/lib/fxConversion";
import { goalErrorMessage } from "../errorMessages";
import { useGoal } from "../hooks";

export default function GoalDetailModal({
  goalId,
  currency = "VND",
  onClose,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const {
    data: goal,
    isLoading,
    isError,
    error,
    refetch,
  } = useGoal(goalId, Boolean(goalId));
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

  if (!goalId) return null;

  return (
    <Modal
      title={
        goal
          ? isEn
            ? `Goal details — ${goal.name}`
            : `Chi tiết mục tiêu — ${goal.name}`
          : isEn
            ? "Goal details"
            : "Chi tiết mục tiêu"
      }
      subtitle={goal?.description || undefined}
      titleId="goal-detail-title"
      size="lg"
      onClose={onClose}
    >
      {isLoading && (
        <Spinner label={isEn ? "Loading goal details…" : "Đang tải chi tiết mục tiêu…"} />
      )}

      {isError && (
        <ErrorState
          message={goalErrorMessage(error)}
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && goal && (
        <div className="space-y-5">
          {/* Tóm tắt chỉ số sắc cạnh 0px */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-[10px] border border-border border-t-2 border-t-income bg-kpi-mint px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">
                {isEn ? "Saved" : "Đã tích lũy"}
              </p>
              <p className="mt-1 text-base font-semibold text-income tabular-nums">
                {canConvert ? "≈ " : ""}
                {formatConverted(goal.current_amount)}
              </p>
              {canConvert && (
                <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                  {formatMoney(goal.current_amount, originalCurrency)}
                </p>
              )}
            </div>
            <div className="rounded-[10px] border border-border border-t-2 border-t-brand-500 bg-kpi-lavender px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">
                {isEn ? "Target" : "Mục tiêu"}
              </p>
              <p className="mt-1 text-base font-semibold text-ink-primary tabular-nums">
                {canConvert ? "≈ " : ""}
                {formatConverted(goal.target_amount)}
              </p>
              {canConvert && (
                <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                  {formatMoney(goal.target_amount, originalCurrency)}
                </p>
              )}
            </div>
            <div className="rounded-[10px] border border-border border-t-2 border-t-brand-400 bg-kpi-violet px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">
                {isEn ? "Progress" : "Tiến độ"}
              </p>
              <p className="mt-1 text-base font-semibold text-brand-700 tabular-nums">
                {Number(goal.progress_percent).toFixed(1)}%
              </p>
            </div>
            <div className="rounded-[10px] border border-border-soft bg-surface px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">
                {isEn ? "Status" : "Trạng thái"}
              </p>
              <div className="mt-1.5">
                {goal.status === "achieved" ? (
                  <Badge variant="income" icon={<Check strokeWidth={2.2} />}>
                    {isEn ? "Achieved" : "Hoàn thành"}
                  </Badge>
                ) : goal.status === "cancelled" ? (
                  <Badge variant="neutral" icon={<X strokeWidth={2} />}>
                    {isEn ? "Cancelled" : "Đã hủy"}
                  </Badge>
                ) : (
                  <Badge variant="brand" icon={<Target strokeWidth={1.85} />}>
                    {isEn ? "Active" : "Đang tích lũy"}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {goal.deadline && (
            <p className="rounded-[10px] border border-border-soft bg-surface px-4 py-3 text-xs text-ink-secondary tabular-nums">
              {isEn ? "Deadline:" : "Hạn chót:"}{" "}
              <strong className="text-ink-primary">{formatDate(goal.deadline)}</strong>
              {goal.monthly_needed != null && (
                <>
                  {" · "}
                  {isEn ? "Recommended monthly:" : "Mức tích lũy khuyến nghị mỗi tháng:"}{" "}
                  <strong className="text-ink-primary">
                    {formatConverted(goal.monthly_needed)}
                  </strong>
                  {canConvert && (
                    <span className="ml-1 text-ink-muted">
                      ({formatMoney(goal.monthly_needed, originalCurrency)})
                    </span>
                  )}
                </>
              )}
            </p>
          )}

          {/* Lịch sử đóng góp dạng timeline dọc */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-ink-primary">
              {isEn
                ? `Contribution history (${goal.contributions?.length ?? 0})`
                : `Lịch sử đóng góp (${goal.contributions?.length ?? 0} lần)`}
            </h3>

            {!goal.contributions || goal.contributions.length === 0 ? (
              <EmptyState
                text={
                  isEn
                    ? "No contributions recorded for this goal yet."
                    : "Chưa có giao dịch đóng góp nào cho mục tiêu này."
                }
              />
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

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border-soft bg-surface px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-income tabular-nums">
                          +{formatConverted(c.amount)}
                          {canConvert && (
                            <span className="ml-1.5 text-xs font-normal text-ink-muted">
                              ({formatMoney(c.amount, originalCurrency)})
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                          {formatDateTime(c.contributed_at)}
                        </p>
                      </div>

                      <span className="rounded-[10px] border border-border-soft bg-shell px-3 py-1 font-mono text-xs text-ink-muted">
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
          {isEn ? "Close" : "Đóng"}
        </Button>
      </div>
    </Modal>
  );
}
