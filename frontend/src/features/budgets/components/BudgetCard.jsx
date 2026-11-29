import { AlertTriangle, Check, Pencil, Trash2, XCircle } from "lucide-react";
import { Badge, Button, Card, RadialGauge } from "@/shared/components";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { PERIOD_TYPE_MAP } from "../constants";
import { useBudgetProgress } from "../hooks";

export default function BudgetCard({
  budget,
  currency = "VND",
  onViewDetail,
  onEdit,
  onDelete,
}) {
  const { data: progress, isLoading } = useBudgetProgress(budget.id);

  const pctNum = progress ? Number(progress.overall_percent_used) : 0;

  const exceededCount =
    progress?.categories?.filter((c) => c.is_exceeded).length ?? 0;
  const warningCount =
    progress?.categories?.filter((c) => c.is_warning && !c.is_exceeded).length ??
    0;

  let gaugeStatus = "brand";
  let statusBadge = {
    variant: "income",
    label: "Ổn",
    icon: <Check strokeWidth={2.2} />,
  };
  if (pctNum >= 100 || exceededCount > 0) {
    gaugeStatus = "danger";
    statusBadge = {
      variant: "danger",
      label: exceededCount > 0 ? `${exceededCount} vượt trần` : "Đã vượt",
      icon: <XCircle strokeWidth={2} />,
    };
  } else if (pctNum >= 80 || warningCount > 0) {
    gaugeStatus = "warning";
    statusBadge = {
      variant: "warning",
      label: warningCount > 0 ? `${warningCount} cảnh báo` : "Sắp chạm trần",
      icon: <AlertTriangle strokeWidth={2} />,
    };
  }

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
              label="đã dùng"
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
                <Badge variant="neutral">Đã lưu trữ</Badge>
              )}
              <span className="text-xs text-ink-muted">
                {PERIOD_TYPE_MAP[budget.period_type] ?? budget.period_type} ·{" "}
                {budget.categories?.length ?? 0} danh mục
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
            <p className="text-xs text-ink-muted">Đã chi / Hạn mức</p>
            <p className="mt-0.5 text-base font-semibold tracking-tight text-ink-primary tabular-nums">
              {progress
                ? formatMoney(progress.total_spent, currency)
                : isLoading
                  ? "…"
                  : formatMoney(0, currency)}{" "}
              <span className="text-xs font-normal text-ink-muted">
                / {formatMoney(budget.total_limit, currency)}
              </span>
            </p>
            <p className="mt-1 text-xs text-ink-secondary tabular-nums">
              Còn lại:{" "}
              <strong className="font-semibold text-ink-primary">
                {progress
                  ? formatMoney(progress.total_remaining, currency)
                  : formatMoney(budget.total_limit, currency)}
              </strong>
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
          Tiến độ & Phân bổ
        </Button>
        <Button variant="secondary" size="sm" onClick={() => onEdit(budget)}>
          <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Sửa kỳ</span>
        </Button>
        <Button
          variant="danger-subtle"
          size="sm"
          className="ml-auto"
          onClick={() => onDelete(budget)}
          aria-label={`Xóa ngân sách ${budget.name}`}
        >
          <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Xóa</span>
        </Button>
      </div>
    </Card>
  );
}
