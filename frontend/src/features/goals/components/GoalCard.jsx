import { Check, History, Pencil, Plus, Target, X } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  RadialGauge,
  RowActionsMenu,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import {
  BASE_ENTITY_CURRENCY,
  convertAmountDecimal,
  useEntityFxRate,
} from "@/shared/lib/fxConversion";

export default function GoalCard({
  goal,
  currency = "VND",
  onContribute,
  onViewDetail,
  onEdit,
  onCancel,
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
  const pct = Number(goal.progress_percent ?? 0);
  const isActive = goal.status === "active";
  const isAchieved = goal.status === "achieved";
  const isCancelled = goal.status === "cancelled";

  return (
    <Card
      as="article"
      tint={isAchieved ? "mint" : "raised"}
      padding="md"
      headerBand={
        <div className="flex items-center justify-between gap-3">
          <h3 className="truncate text-base font-semibold tracking-[-0.01em] text-ink-primary">
            {goal.name}
          </h3>
          {isAchieved ? (
            <Badge variant="income" icon={<Check strokeWidth={2.2} />}>
              {isEn ? "Achieved" : "Đã hoàn thành"}
            </Badge>
          ) : isCancelled ? (
            <Badge variant="neutral" icon={<X strokeWidth={2} />}>
              {isEn ? "Cancelled" : "Đã hủy"}
            </Badge>
          ) : (
            <Badge variant="brand" icon={<Target strokeWidth={1.85} />}>
              {isEn ? "Active" : "Đang tích lũy"}
            </Badge>
          )}
        </div>
      }
      className={[
        "flex flex-col justify-between gap-5",
        isCancelled ? "opacity-75" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="space-y-4">
        {(goal.description || !isAchieved || goal.achieved_at) && (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              {goal.description ? (
                <p className="line-clamp-2 text-[13px] leading-relaxed text-ink-secondary">
                  {goal.description}
                </p>
              ) : isAchieved && goal.achieved_at ? (
                <p className="text-[13px] text-income">
                  {isEn ? "Completed" : "Hoàn thành"} · {formatDate(goal.achieved_at)}
                </p>
              ) : null}
            </div>

            {!isAchieved && (
              <RadialGauge
                value={pct}
                status={isCancelled ? "neutral" : "brand"}
                size={84}
              />
            )}
          </div>
        )}

        {/* Số tiền tích lũy + ProgressBar */}
        <div className="space-y-2">
          <div>
            <p className="text-base font-semibold tracking-tight text-ink-primary tabular-nums">
              {canConvert ? "≈ " : ""}
              {formatConverted(goal.current_amount)}{" "}
              <span className="text-xs font-normal text-ink-secondary">
                / {formatConverted(goal.target_amount)}
              </span>
            </p>
            {canConvert && (
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {isEn ? "Orig:" : "Gốc:"}{" "}
                {formatMoney(goal.current_amount, originalCurrency)} /{" "}
                {formatMoney(goal.target_amount, originalCurrency)}
              </p>
            )}
          </div>

          {!isAchieved && (
            <>
              <ProgressBar
                value={pct}
                status="brand"
                ariaLabel={isEn ? `Progress for ${goal.name}` : `Tiến độ mục tiêu ${goal.name}`}
              />
              {/* 25 / 50 / 75 / 100% milestone chips */}
              <div className="flex items-center justify-between gap-1 pt-0.5">
                {[25, 50, 75, 100].map((m) => {
                  const reached = pct >= m;
                  return (
                    <span
                      key={m}
                      className={[
                        "rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                        reached
                          ? "bg-income-bg text-income"
                          : "bg-surface-2 text-ink-muted",
                      ].join(" ")}
                    >
                      {m}%
                    </span>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* 3 chỉ số mini-stat */}
        {!isAchieved ? (
          <div className="grid grid-cols-3 gap-2 rounded-[12px] border border-border-soft bg-surface-2 p-3 text-xs">
            <div className="min-w-0">
              <span className="text-[11px] text-ink-muted">
                {isEn ? "Progress" : "Tiến độ"}
              </span>
              <p className="mt-0.5 truncate font-semibold text-brand-700 tabular-nums">
                {pct.toFixed(1)}%
              </p>
            </div>

            <div className="min-w-0">
              <span className="text-[11px] text-ink-muted">
                {isEn ? "Remaining" : "Còn thiếu"}
              </span>
              <p className="mt-0.5 truncate font-semibold text-ink-primary tabular-nums">
                {formatConverted(goal.remaining)}
              </p>
              {canConvert && (
                <p className="truncate text-[10px] text-ink-muted tabular-nums">
                  {formatMoney(goal.remaining, originalCurrency)}
                </p>
              )}
            </div>

            <div className="min-w-0">
              <span className="text-[11px] text-ink-muted">
                {goal.monthly_needed != null
                  ? isEn
                    ? "Monthly"
                    : "Góp / tháng"
                  : isEn
                    ? "Deadline"
                    : "Hạn chót"}
              </span>
              <p className="mt-0.5 truncate font-semibold text-ink-primary tabular-nums">
                {goal.monthly_needed != null
                  ? formatConverted(goal.monthly_needed)
                  : goal.deadline
                    ? formatDate(goal.deadline)
                    : isEn
                      ? "No deadline"
                      : "Không hạn"}
              </p>
              {canConvert && goal.monthly_needed != null && (
                <p className="truncate text-[10px] text-ink-muted tabular-nums">
                  {formatMoney(goal.monthly_needed, originalCurrency)}
                </p>
              )}
            </div>
          </div>
        ) : (
          goal.description && goal.achieved_at && (
            <p className="text-xs font-medium text-income tabular-nums">
              {isEn ? "Completed" : "Hoàn thành"} · {formatDate(goal.achieved_at)}
            </p>
          )
        )}

        {!isAchieved && goal.deadline && goal.monthly_needed != null && (
          <p className="text-xs text-ink-secondary tabular-nums">
            {isEn ? "Target deadline:" : "Hạn chót dự kiến:"} {formatDate(goal.deadline)}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-ink-primary/8 pt-4">
        {isActive && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => onContribute(goal)}
          >
            <Plus className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>{isEn ? "Contribute" : "Góp tiền"}</span>
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          className={isAchieved ? "bg-shell/85 hover:bg-shell" : ""}
          onClick={() => onViewDetail(goal)}
        >
          <History className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{isEn ? "History" : "Lịch sử"}</span>
        </Button>
        {isActive && (
          <div className="ml-auto">
            <RowActionsMenu
              ariaLabel={isEn ? `Actions for ${goal.name}` : `Thao tác cho ${goal.name}`}
              items={[
                {
                  key: "edit",
                  label: isEn ? "Edit goal" : "Sửa mục tiêu",
                  icon: Pencil,
                  onClick: () => onEdit(goal),
                },
                {
                  key: "cancel",
                  label: isEn ? "Cancel goal" : "Hủy mục tiêu",
                  icon: X,
                  danger: true,
                  onClick: () => onCancel(goal),
                },
              ]}
            />
          </div>
        )}
      </div>
    </Card>
  );
}
