import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

const checkIcon = (
  <svg
    className="size-3 shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3.5 8.5l3 3 6-6.5" />
  </svg>
);

const warnIcon = (
  <svg
    className="size-3 shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 3v5.5M8 11.5h.01" />
  </svg>
);

const exceededIcon = (
  <svg
    className="size-3 shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="8" cy="8" r="5.75" />
    <path d="M5.75 5.75l4.5 4.5M10.25 5.75l-4.5 4.5" />
  </svg>
);

function resolveBudgetState({ isExceeded, isWarning, percentNum }) {
  if (isExceeded || percentNum >= 100) {
    return {
      label: "Đã vượt",
      badgeClass: "border-danger-border bg-danger-soft text-danger",
      barClass: "bg-danger",
      percentClass: "text-danger",
      icon: exceededIcon,
    };
  }
  if (isWarning || percentNum >= 80) {
    return {
      label: "Sắp chạm hạn mức",
      badgeClass: "border-warning-border bg-warning-soft text-warning",
      barClass: "bg-warning",
      percentClass: "text-warning",
      icon: warnIcon,
    };
  }
  return {
    label: "Ổn",
    badgeClass: "border-income-border bg-income-soft text-income",
    barClass: "bg-brand",
    percentClass: "text-ink-primary",
    icon: checkIcon,
  };
}

function BudgetSkeleton() {
  return (
    <div className="space-y-4 px-5 py-4" aria-busy="true" aria-label="Đang tải tiến độ ngân sách">
      <div className="rounded-lg border border-border bg-surface-subtle p-3.5 space-y-2">
        <div className="h-3.5 w-36 animate-pulse rounded bg-surface-hover" />
        <div className="h-5 w-48 animate-pulse rounded bg-surface-hover" />
        <div className="h-2 w-full animate-pulse rounded-full bg-surface-hover" />
      </div>
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="space-y-2">
          <div className="flex justify-between gap-2">
            <div className="h-3.5 w-28 animate-pulse rounded bg-surface-hover" />
            <div className="h-3.5 w-24 animate-pulse rounded bg-surface-hover" />
          </div>
          <div className="h-1.5 w-full animate-pulse rounded-full bg-surface-hover" />
        </div>
      ))}
    </div>
  );
}

const BudgetOverviewSection = memo(function BudgetOverviewSection({
  budget,
  progress,
  otherActiveCount = 0,
  currency = "VND",
  isLoading,
  isError,
  errorMessage,
  onRetry,
}) {
  const hasValidProgress = Boolean(
    progress &&
      progress.total_spent !== undefined &&
      progress.total_limit !== undefined &&
      progress.start_date &&
      progress.end_date
  );

  const sortedCategories = useMemo(() => {
    const raw = progress?.categories ?? [];
    return raw.toSorted((a, b) => {
      const rankA = a.is_exceeded ? 2 : a.is_warning ? 1 : 0;
      const rankB = b.is_exceeded ? 2 : b.is_warning ? 1 : 0;
      if (rankB !== rankA) return rankB - rankA;
      return Number(b.percent_used ?? 0) - Number(a.percent_used ?? 0);
    });
  }, [progress?.categories]);

  const overallPercent = hasValidProgress
    ? Number(progress.overall_percent_used ?? 0)
    : 0;
  const overallClamped = Math.min(100, Math.max(0, overallPercent));
  const anyExceeded = sortedCategories.some((c) => c.is_exceeded);
  const anyWarning = sortedCategories.some((c) => c.is_warning);

  const overallState = resolveBudgetState({
    isExceeded: anyExceeded || overallPercent >= 100,
    isWarning: anyWarning || overallPercent >= 80,
    percentNum: overallPercent,
  });

  return (
    <SectionCard
      title="Ngân sách tháng này"
      subtitle={
        budget && hasValidProgress
          ? `${progress.name} (${formatDate(progress.start_date)} – ${formatDate(progress.end_date)})`
          : "Theo dõi mức chi tiêu thực tế so với hạn mức"
      }
      actionLabel="Quản lý ngân sách"
      actionTo="/budgets"
    >
      {isLoading ? (
        <BudgetSkeleton />
      ) : isError ? (
        <SectionErrorBlock message={errorMessage} onRetry={onRetry} />
      ) : !budget || !hasValidProgress ? (
        <div className="flex flex-col items-center justify-center px-6 py-9 text-center">
          <p className="text-sm font-medium text-ink-primary">
            Chưa có ngân sách áp dụng cho thời điểm hiện tại
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-secondary">
            {otherActiveCount > 0
              ? `Bạn có ${otherActiveCount} kỳ ngân sách ở giai đoạn khác, nhưng chưa có kỳ nào bao phủ ngày hôm nay.`
              : "Thiết lập kỳ ngân sách theo tháng và phân bổ hạn mức từng danh mục để nhận cảnh báo sớm khi chi tiêu tăng cao."}
          </p>
          <Link
            to="/budgets"
            className="mt-4 inline-flex h-8 items-center justify-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-medium text-ink-primary transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Thiết lập ngân sách
          </Link>
        </div>
      ) : (
        <div className="space-y-4 px-5 py-4">
          {/* Tổng quan toàn kỳ */}
          <div className="rounded-lg border border-border bg-surface-subtle p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">
                Tổng thực chi / Hạn mức kỳ
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${overallState.badgeClass}`}
              >
                {overallState.icon}
                <span>{overallState.label}</span>
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-base font-semibold tracking-tight text-ink-primary tabular-nums">
                {formatMoney(progress.total_spent, currency)}{" "}
                <span className="text-xs font-normal text-ink-secondary">
                  / {formatMoney(progress.total_limit, currency)}
                </span>
              </p>
              <span
                className={`text-sm font-semibold tabular-nums ${overallState.percentClass}`}
              >
                {overallPercent.toFixed(1)}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-label={`Tiến độ tổng ngân sách ${progress.name}`}
              aria-valuenow={Math.round(overallPercent)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-active"
            >
              <div
                className={`h-full rounded-full transition-all ${overallState.barClass}`}
                style={{ width: `${overallClamped}%` }}
              />
            </div>
          </div>

          {/* Danh sách tiến độ từng danh mục */}
          {sortedCategories.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border-strong px-4 py-4 text-center">
              <p className="text-xs text-ink-secondary">
                Kỳ ngân sách này chưa phân bổ hạn mức chi tiết cho từng danh mục.
              </p>
              <Link
                to="/budgets"
                className="mt-2 inline-block text-xs font-medium text-brand hover:underline"
              >
                Phân bổ danh mục tại trang Ngân sách
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {sortedCategories.map((cat) => {
                const pct = Number(cat.percent_used ?? 0);
                const clamped = Math.min(100, Math.max(0, pct));
                const state = resolveBudgetState({
                  isExceeded: Boolean(cat.is_exceeded),
                  isWarning: Boolean(cat.is_warning),
                  percentNum: pct,
                });

                return (
                  <li key={cat.category_id} className="py-3 first:pt-1 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium text-ink-primary">
                          {cat.category_name}
                        </span>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${state.badgeClass}`}
                        >
                          {state.icon}
                          <span>{state.label}</span>
                        </span>
                      </div>

                      <span
                        className={`text-xs font-semibold tabular-nums ${state.percentClass}`}
                      >
                        {pct.toFixed(1)}%
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 text-xs text-ink-secondary tabular-nums">
                      <span>
                        {formatMoney(cat.spent_amount, currency)} /{" "}
                        {formatMoney(cat.limit_amount, currency)}
                      </span>
                      <span className="text-ink-muted">
                        Còn lại {formatMoney(cat.remaining_amount, currency)}
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={`Ngân sách danh mục ${cat.category_name}`}
                      aria-valuenow={Math.round(pct)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-active"
                    >
                      <div
                        className={`h-full rounded-full transition-all ${state.barClass}`}
                        style={{ width: `${clamped}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </SectionCard>
  );
});

export default BudgetOverviewSection;
