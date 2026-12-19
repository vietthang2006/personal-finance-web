import { ArrowUpRight, Calendar, Check, Pencil, Plus, Target, X } from "lucide-react";
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  ProgressBar,
  RadialGauge,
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
import GoalPlannerSimulator from "./GoalPlannerSimulator";

export default function GoalDetailDrawer({
  goalId,
  currency = "VND",
  onClose,
  onContribute,
  onEdit,
  onCancel,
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

  const pct = goal ? Number(goal.progress_percent ?? 0) : 0;
  const isActive = goal?.status === "active";
  const isAchieved = goal?.status === "achieved";

  return (
    <Drawer
      open={Boolean(goalId)}
      side="right"
      title={goal ? goal.name : isEn ? "Goal details" : "Chi tiết mục tiêu"}
      subtitle={goal?.description || undefined}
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
          {/* Progress Overview Hero */}
          <div className="flex items-center gap-4 rounded-[14px] border border-border bg-surface-2 p-4">
            <RadialGauge
              value={pct}
              status={isAchieved ? "income" : isActive ? "brand" : "neutral"}
              size={86}
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {isAchieved ? (
                  <Badge variant="income" icon={<Check strokeWidth={2.2} />}>
                    {isEn ? "Achieved" : "Đã hoàn thành"}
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

              <p className="text-base font-bold text-ink-primary tabular-nums">
                {canConvert ? "≈ " : ""}
                {formatConverted(goal.current_amount)}
                <span className="text-xs font-normal text-ink-muted">
                  {" "}
                  / {formatConverted(goal.target_amount)}
                </span>
              </p>

              <ProgressBar
                value={pct}
                status={isAchieved ? "income" : "brand"}
                height="sm"
                ariaLabel={goal.name}
              />

              <p className="text-xs text-ink-secondary tabular-nums">
                {isEn ? "Remaining:" : "Còn thiếu:"}{" "}
                <strong className="font-semibold text-ink-primary">
                  {formatConverted(goal.remaining)}
                </strong>
              </p>
            </div>
          </div>

          {/* Deadline & Backend Recommended Monthly */}
          {(goal.deadline || goal.monthly_needed != null) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-border-soft bg-surface-1 px-4 py-3 text-xs tabular-nums">
              {goal.deadline && (
                <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                  <Calendar className="size-3.5 text-brand" aria-hidden="true" />
                  <span>{isEn ? "Target date:" : "Hạn hoàn thành:"}</span>
                  <strong className="text-ink-primary">{formatDate(goal.deadline)}</strong>
                </span>
              )}
              {goal.monthly_needed != null && (
                <span className="text-ink-secondary">
                  {isEn ? "Need:" : "Cần góp:"}{" "}
                  <strong className="text-brand-700">
                    {formatConverted(goal.monthly_needed)}/{isEn ? "mo" : "tháng"}
                  </strong>
                </span>
              )}
            </div>
          )}

          {/* Direct Actions for Active Goal */}
          {isActive && (
            <div className="flex flex-wrap items-center gap-2">
              {onContribute && (
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    onContribute(goal);
                  }}
                >
                  <Plus className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{isEn ? "Contribute" : "Góp tiền"}</span>
                </Button>
              )}
              {onEdit && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onEdit(goal);
                  }}
                >
                  <Pencil className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
                  <span>{isEn ? "Edit" : "Sửa"}</span>
                </Button>
              )}
              {onCancel && (
                <Button
                  variant="danger-subtle"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onCancel(goal);
                  }}
                >
                  <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{isEn ? "Cancel goal" : "Hủy mục tiêu"}</span>
                </Button>
              )}
            </div>
          )}

          {/* Frontend-Only Goal Planner Mini-Simulator */}
          {isActive && (
            <GoalPlannerSimulator
              key={goal.id}
              goal={goal}
              originalCurrency={originalCurrency}
              formatConverted={formatConverted}
            />
          )}

          {/* Contribution Timeline */}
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
              <ol className="relative space-y-2.5 pl-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-brand-100">
                {goal.contributions.map((c) => (
                  <li key={c.id} className="relative">
                    <span
                      className="absolute -left-6 top-3 flex size-6 items-center justify-center rounded-full bg-income-bg text-income ring-4 ring-surface-1"
                      aria-hidden="true"
                    >
                      <ArrowUpRight className="size-3.5" strokeWidth={2} />
                    </span>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border-soft bg-surface-2 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-income tabular-nums">
                          +{formatConverted(c.amount)}
                          {canConvert && (
                            <span className="ml-1.5 text-xs font-normal text-ink-muted">
                              ({formatMoney(c.amount, originalCurrency)})
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                          {formatDateTime(c.contributed_at)}
                        </p>
                      </div>

                      <span className="rounded-[8px] border border-border bg-surface-1 px-2.5 py-0.5 font-mono text-[11px] text-ink-muted">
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
    </Drawer>
  );
}
