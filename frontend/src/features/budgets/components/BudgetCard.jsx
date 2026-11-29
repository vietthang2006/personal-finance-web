import { Button } from "@/shared/components";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { BUDGET_STATUS_MAP, PERIOD_TYPE_MAP } from "../constants";
import { useBudgetProgress } from "../hooks";

export default function BudgetCard({
  budget,
  currency = "VND",
  onViewDetail,
  onEdit,
  onDelete,
}) {
  const { data: progress, isLoading } = useBudgetProgress(budget.id);

  const statusInfo = BUDGET_STATUS_MAP[budget.status] ?? {
    label: budget.status,
    badgeClass: "border-border bg-surface-subtle text-ink-secondary",
  };

  const pctNum = progress ? Number(progress.overall_percent_used) : 0;
  const clampedWidth = Math.min(100, Math.max(0, pctNum));

  const exceededCount =
    progress?.categories?.filter((c) => c.is_exceeded).length ?? 0;
  const warningCount =
    progress?.categories?.filter((c) => c.is_warning && !c.is_exceeded).length ??
    0;

  let barColor = "bg-brand";
  if (pctNum >= 100 || exceededCount > 0) {
    barColor = "bg-danger";
  } else if (pctNum >= 80 || warningCount > 0) {
    barColor = "bg-expense";
  }

  return (
    <article className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5 transition-colors hover:border-border-strong">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusInfo.badgeClass}`}
              >
                {statusInfo.label}
              </span>
              <span className="inline-flex items-center rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-xs text-ink-secondary">
                {PERIOD_TYPE_MAP[budget.period_type] ?? budget.period_type}
              </span>
            </div>
            <h3 className="mt-2.5 truncate text-base font-semibold tracking-tight text-ink-primary">
              {budget.name}
            </h3>
            <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
              {formatDate(budget.start_date)} → {formatDate(budget.end_date)}
            </p>
          </div>

          <span className="shrink-0 rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
            {budget.categories?.length ?? 0} danh mục
          </span>
        </div>

        {/* Tiến độ ngân sách */}
        <div className="mt-5 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-ink-secondary">Thực chi / Tổng hạn mức</p>
              <p className="mt-0.5 text-lg font-semibold tracking-tight text-ink-primary tabular-nums">
                {progress
                  ? formatMoney(progress.total_spent, currency)
                  : isLoading
                    ? "..."
                    : formatMoney(0, currency)}{" "}
                <span className="text-xs font-normal text-ink-secondary">
                  / {formatMoney(budget.total_limit, currency)}
                </span>
              </p>
            </div>

            {progress && (
              <span
                className={[
                  "text-sm font-semibold tabular-nums",
                  pctNum >= 100
                    ? "text-danger"
                    : pctNum >= 80
                      ? "text-expense"
                      : "text-brand",
                ].join(" ")}
              >
                {pctNum.toFixed(1)}%
              </span>
            )}
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-hover">
            <div
              className={`h-full rounded-full transition-all ${barColor}`}
              style={{ width: `${clampedWidth}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-muted tabular-nums">
              Còn lại:{" "}
              <strong className="font-medium text-ink-primary">
                {progress
                  ? formatMoney(progress.total_remaining, currency)
                  : formatMoney(budget.total_limit, currency)}
              </strong>
            </span>

            <div className="flex items-center gap-1.5">
              {exceededCount > 0 && (
                <span className="rounded-md border border-danger-border bg-danger-soft px-1.5 py-0.5 text-[11px] font-medium text-danger">
                  {exceededCount} vượt trần
                </span>
              )}
              {warningCount > 0 && (
                <span className="rounded-md border border-warning-border bg-warning-soft px-1.5 py-0.5 text-[11px] font-medium text-warning">
                  {warningCount} cảnh báo
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-border pt-3.5">
        <Button
          variant="primary"
          size="sm"
          onClick={() => onViewDetail(budget)}
        >
          Tiến độ & Phân bổ
        </Button>
        <Button variant="secondary" size="sm" onClick={() => onEdit(budget)}>
          Sửa kỳ
        </Button>
        <Button
          variant="danger-subtle"
          size="sm"
          className="ml-auto"
          onClick={() => onDelete(budget)}
        >
          Xóa
        </Button>
      </div>
    </article>
  );
}
