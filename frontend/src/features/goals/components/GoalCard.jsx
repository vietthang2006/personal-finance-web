import { Check, History, Pencil, Plus, Target, X } from "lucide-react";
import { Badge, Button, Card, ProgressBar, RadialGauge } from "@/shared/components";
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
      tint={isAchieved ? "mint" : "default"}
      padding="md"
      className={[
        "flex flex-col justify-between gap-5",
        isCancelled ? "opacity-75" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {isAchieved ? (
              <Badge
                variant="income"
                className="bg-shell/85"
                icon={<Check strokeWidth={2.2} />}
              >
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

            <h3 className="mt-2.5 truncate text-lg font-semibold tracking-[-0.01em] text-ink-primary">
              {goal.name}
            </h3>
            {goal.description && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                {goal.description}
              </p>
            )}
          </div>

          <RadialGauge
            value={pct}
            status={isAchieved ? "income" : "brand"}
            size={84}
            segments={24}
          />
        </div>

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

          <ProgressBar
            value={pct}
            status={isAchieved ? "income" : "brand"}
            ariaLabel={isEn ? `Progress for ${goal.name}` : `Tiến độ mục tiêu ${goal.name}`}
          />
        </div>

        {/* 3 chỉ số mini-stat */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-shell/85 p-3 text-xs">
          <div className="min-w-0">
            <span className="text-[11px] text-ink-muted">
              {isEn ? "Progress" : "Tiến độ"}
            </span>
            <p
              className={[
                "mt-0.5 truncate font-semibold tabular-nums",
                isAchieved ? "text-income" : "text-brand-700",
              ].join(" ")}
            >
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

        {goal.deadline && goal.monthly_needed != null && (
          <p className="text-xs text-ink-secondary tabular-nums">
            {isEn ? "Target deadline:" : "Hạn chót dự kiến:"} {formatDate(goal.deadline)}
          </p>
        )}
        {isAchieved && goal.achieved_at && (
          <p className="text-xs font-medium text-income tabular-nums">
            {isEn ? "Achieved on" : "Hoàn thành ngày"} {formatDate(goal.achieved_at)}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-ink-primary/8 pt-4">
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
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(goal)}
              aria-label={isEn ? `Edit goal ${goal.name}` : `Sửa mục tiêu ${goal.name}`}
            >
              <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{isEn ? "Edit" : "Sửa"}</span>
            </Button>
            <Button
              variant="danger-subtle"
              size="sm"
              className="ml-auto"
              onClick={() => onCancel(goal)}
            >
              {isEn ? "Cancel" : "Hủy"}
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
