import { AlertTriangle, Check, Pencil, Trash2, XCircle } from "lucide-react";
import { Badge, Button, Card, RadialGauge } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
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
  if (pctNum >= 100 || exceededCount > 0) {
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

  return (
    <Card
      as="article"
      tint="default"
      padding="md"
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

        {/* Thông tin kỳ & số liệu bên phải */}
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={statusBadge.variant} icon={statusBadge.icon}>
                {statusBadge.label}
              </Badge>
              {budget.status === "archived" && (
                <Badge variant="neutral">{isEn ? "Archived" : "Đã lưu trữ"}</Badge>
              )}
              <span className="text-xs text-ink-muted">
                {isEn
                  ? (PERIOD_TYPE_EN[budget.period_type] ?? budget.period_type)
                  : (PERIOD_TYPE_MAP[budget.period_type] ?? budget.period_type)}{" "}
                · {budget.categories?.length ?? 0}{" "}
                {isEn ? "categories" : "danh mục"}
              </span>
            </div>

            <h3 className="mt-2 truncate text-lg font-semibold tracking-[-0.01em] text-ink-primary">
              {budget.name}
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
              {formatDate(budget.start_date)} – {formatDate(budget.end_date)}
            </p>
          </div>

          <div className="rounded-2xl bg-shell px-4 py-3">
            <p className="text-xs text-ink-muted">
              {isEn ? "Spent / Limit" : "Đã chi / Hạn mức"}
            </p>
            <p className="mt-0.5 text-base font-semibold tracking-tight text-ink-primary tabular-nums">
              {isLoading ? "…" : `${canConvert ? "≈ " : ""}${formatConverted(spentRaw)}`}{" "}
              <span className="text-xs font-normal text-ink-muted">
                / {formatConverted(budget.total_limit)}
              </span>
            </p>
            {canConvert && !isLoading && (
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {isEn ? "Orig:" : "Gốc:"}{" "}
                {formatMoney(spentRaw, originalCurrency)} /{" "}
                {formatMoney(budget.total_limit, originalCurrency)}
              </p>
            )}
            <p className="mt-1 text-xs text-ink-secondary tabular-nums">
              {isEn ? "Remaining:" : "Còn lại:"}{" "}
              <strong className="font-semibold text-ink-primary">
                {formatConverted(remainingRaw)}
              </strong>
              {canConvert && (
                <span className="ml-1.5 text-[11px] text-ink-muted">
                  ({formatMoney(remainingRaw, originalCurrency)})
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border-soft pt-4">
        <Button
          variant="primary"
          size="sm"
          onClick={() => onViewDetail(budget)}
        >
          {isEn ? "Progress & Allocation" : "Tiến độ & Phân bổ"}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => onEdit(budget)}>
          <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{isEn ? "Edit period" : "Sửa kỳ"}</span>
        </Button>
        <Button
          variant="danger-subtle"
          size="sm"
          className="ml-auto"
          onClick={() => onDelete(budget)}
          aria-label={isEn ? `Delete budget ${budget.name}` : `Xóa ngân sách ${budget.name}`}
        >
          <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{isEn ? "Delete" : "Xóa"}</span>
        </Button>
      </div>
    </Card>
  );
}
