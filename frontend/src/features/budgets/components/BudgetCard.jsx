import { useState } from "react";
import { AlertTriangle, Check, Pencil, Trash2, XCircle } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Money,
  ProgressBar,
  RadialGauge,
  RowActionsMenu,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { formatPlural } from "@/shared/lib/formatPlural";
import {
  BASE_ENTITY_CURRENCY,
  convertAmountDecimal,
  useEntityFxRate,
} from "@/shared/lib/fxConversion";
import { PERIOD_TYPE_MAP } from "../constants";
import { useBudgetProgress } from "../hooks";

const PERIOD_TYPE_EN = {
  monthly: "Monthly",
  weekly: "Weekly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  custom: "Custom",
};

export default function BudgetCard({
  budget,
  currency = "VND",
  onViewDetail,
  onEdit,
  onDelete,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [nowMs] = useState(() => Date.now());
  const { data: progress, isLoading } = useBudgetProgress(budget.id);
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

  const pctNum = progress ? Number(progress.overall_percent_used) : 0;
  const allocatedCount =
    progress?.categories?.length ?? budget.categories?.length ?? 0;

  const exceededCount =
    progress?.categories?.filter((c) => c.is_exceeded).length ?? 0;
  const warningCount =
    progress?.categories?.filter((c) => c.is_warning && !c.is_exceeded).length ??
    0;

  let gaugeStatus = "brand";
  let statusBadge = {
    variant: "income",
    label: isEn ? "On track" : "Ổn",
    icon: <Check strokeWidth={2.2} />,
  };
  if (allocatedCount === 0 && pctNum === 0) {
    gaugeStatus = "neutral";
    statusBadge = {
      variant: "neutral",
      label: isEn ? "Not configured" : "Chưa thiết lập",
      icon: null,
    };
  } else if (pctNum >= 100 || exceededCount > 0) {
    gaugeStatus = "danger";
    statusBadge = {
      variant: "danger",
      label:
        exceededCount > 0
          ? isEn
            ? `${exceededCount} exceeded`
            : `${exceededCount} vượt trần`
          : isEn
            ? "Exceeded"
            : "Đã vượt",
      icon: <XCircle strokeWidth={2} />,
    };
  } else if (pctNum >= 80 || warningCount > 0) {
    gaugeStatus = "warning";
    statusBadge = {
      variant: "warning",
      label:
        warningCount > 0
          ? isEn
            ? `${warningCount} warning`
            : `${warningCount} cảnh báo`
          : isEn
            ? "Near limit"
            : "Sắp chạm trần",
      icon: <AlertTriangle strokeWidth={2} />,
    };
  }

  const spentRaw = progress ? progress.total_spent : 0;
  const remainingRaw = progress ? progress.total_remaining : budget.total_limit;

  // Compute expected pace marker (0-100%) from today's date inside [start_date, end_date]
  let pacePercent = null;
  if (budget.start_date && budget.end_date) {
    const startMs = Date.parse(budget.start_date);
    const endMs = Date.parse(budget.end_date);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      if (nowMs >= startMs && nowMs <= endMs) {
        pacePercent = Math.round(((nowMs - startMs) / (endMs - startMs)) * 100);
      }
    }
  }
  const projectedPct =
    pacePercent && pacePercent >= 10 && pctNum > 0
      ? Math.round((pctNum / pacePercent) * 100)
      : null;

  return (
    <Card
      as="article"
      tint="raised"
      padding="md"
      headerBand={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold tracking-[-0.01em] text-ink-primary">
              {budget.name}
            </h3>
            <p className="mt-0.5 font-mono text-[11px] text-ink-muted tabular-nums">
              {formatDate(budget.start_date)} – {formatDate(budget.end_date)} ·{" "}
              {isEn
                ? (PERIOD_TYPE_EN[budget.period_type] ?? budget.period_type)
                : (PERIOD_TYPE_MAP[budget.period_type] ?? budget.period_type)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={statusBadge.variant} icon={statusBadge.icon}>
              {statusBadge.label}
            </Badge>
            {budget.status === "archived" && (
              <Badge variant="neutral">{isEn ? "Archived" : "Đã lưu trữ"}</Badge>
            )}
          </div>
        </div>
      }
      className="flex flex-col justify-between gap-5"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        {/* RadialGauge bên trái */}
        <div className="flex justify-center sm:shrink-0">
          {isLoading ? (
            <div className="size-[116px] rounded-full skeleton-shimmer" />
          ) : (
            <RadialGauge
              value={pctNum}
              label={isEn ? "used" : "đã dùng"}
              status={gaugeStatus}
              size={116}
              segments={30}
            />
          )}
        </div>

        {/* Thông tin số liệu bên phải */}
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-[13px] font-medium text-ink-secondary">
            {formatPlural(
              allocatedCount,
              {
                enOne: "allocated category",
                enOther: "allocated categories",
                vi: "danh mục đã phân bổ",
              },
              lang
            )}
          </p>

          <div className="space-y-3 rounded-[12px] border border-border-soft bg-surface-2 px-4 py-3.5">
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div className="min-w-0">
                <p className="text-[11px] text-ink-muted">
                  {isEn ? "Planned" : "Kế hoạch"}
                </p>
                <p className="mt-0.5 truncate font-semibold text-ink-primary">
                  {formatConverted(budget.total_limit)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-ink-muted">
                  {isEn ? "Actual" : "Thực chi"}
                </p>
                <p className="mt-0.5 truncate font-semibold text-ink-primary">
                  {isLoading ? "…" : (
                    <Money
                      value={canConvert ? convertAmountDecimal(spentRaw, originalCurrency, currency, rate) ?? spentRaw : spentRaw}
                      currency={canConvert ? currency : originalCurrency}
                      approx={canConvert}
                    />
                  )}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-ink-muted">
                  {isEn ? "Remaining" : "Còn lại"}
                </p>
                <p
                  className={[
                    "mt-0.5 truncate font-semibold",
                    Number(remainingRaw) < 0 ? "text-expense" : "text-income",
                  ].join(" ")}
                >
                  {formatConverted(remainingRaw)}
                </p>
              </div>
            </div>

            <ProgressBar
              value={pctNum}
              status={gaugeStatus === "neutral" ? "brand" : gaugeStatus}
              paceMarker={pacePercent}
              paceLabel={
                pacePercent != null
                  ? isEn
                    ? `Expected pace today: ${pacePercent}%`
                    : `Mốc tiến độ kỳ hôm nay: ${pacePercent}%`
                  : undefined
              }
              ariaLabel={budget.name}
            />

            {projectedPct != null && allocatedCount > 0 && (
              <p className="text-xs text-ink-secondary tabular-nums">
                {projectedPct > 100
                  ? isEn
                    ? `At this pace you'll exceed by ${projectedPct - 100}%.`
                    : `Với tốc độ hiện tại bạn sẽ vượt khoảng ${projectedPct - 100}%.`
                  : isEn
                    ? `Projected end-of-period usage: ~${projectedPct}%.`
                    : `Dự báo cuối kỳ sử dụng khoảng ~${projectedPct}%.`}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-soft pt-4">
        <Button
          variant="primary"
          size="sm"
          onClick={() => onViewDetail(budget)}
        >
          {isEn ? "Progress & Allocation" : "Tiến độ & Phân bổ"}
        </Button>

        <RowActionsMenu
          ariaLabel={isEn ? `Actions for ${budget.name}` : `Thao tác cho ${budget.name}`}
          items={[
            {
              key: "edit",
              label: isEn ? "Edit period" : "Sửa kỳ ngân sách",
              icon: Pencil,
              onClick: () => onEdit(budget),
            },
            {
              key: "delete",
              label: isEn ? "Delete budget" : "Xóa ngân sách",
              icon: Trash2,
              danger: true,
              onClick: () => onDelete(budget),
            },
          ]}
        />
      </div>
    </Card>
  );
}
