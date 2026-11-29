import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Check, PieChart, XCircle } from "lucide-react";
import { Avatar, Badge, ProgressBar, RadialGauge } from "@/shared/components";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

function resolveBudgetState({ isExceeded, isWarning, percentNum }) {
  if (isExceeded || percentNum >= 100) {
    return {
      label: "Đã vượt",
      badgeVariant: "danger",
      barStatus: "danger",
      gaugeStatus: "danger",
      percentClass: "text-danger",
      icon: <XCircle strokeWidth={2} />,
    };
  }
  if (isWarning || percentNum >= 80) {
    return {
      label: "Sắp chạm hạn mức",
      badgeVariant: "warning",
      barStatus: "warning",
      gaugeStatus: "warning",
      percentClass: "text-warning",
      icon: <AlertTriangle strokeWidth={2} />,
    };
  }
  return {
    label: "Ổn",
    badgeVariant: "income",
    barStatus: "brand",
    gaugeStatus: "brand",
    percentClass: "text-brand-700",
    icon: <Check strokeWidth={2.2} />,
  };
}

function BudgetSkeleton() {
  return (
    <div
      className="space-y-5 px-6 pb-6 pt-2"
      aria-busy="true"
      aria-label="Đang tải tiến độ ngân sách"
    >
      <div className="flex flex-col items-center gap-3 py-2">
        <div className="size-40 rounded-full skeleton-shimmer" />
        <div className="h-4 w-44 rounded-full skeleton-shimmer" />
      </div>
      {[0, 1].map((idx) => (
        <div key={idx} className="space-y-2">
          <div className="flex justify-between gap-2">
            <div className="h-4 w-28 rounded-full skeleton-shimmer" />
            <div className="h-4 w-16 rounded-full skeleton-shimmer" />
          </div>
          <div className="h-2 w-full rounded-full skeleton-shimmer" />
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
          ? `${progress.name} · ${formatDate(progress.start_date)} – ${formatDate(progress.end_date)}`
          : "Theo dõi mức chi tiêu so với hạn mức"
      }
      actionLabel="Quản lý"
      actionTo="/budgets"
      className="h-full"
    >
      {isLoading ? (
        <BudgetSkeleton />
      ) : isError ? (
        <SectionErrorBlock message={errorMessage} onRetry={onRetry} />
      ) : !budget || !hasValidProgress ? (
        <div className="flex flex-col items-center justify-center px-6 pb-9 pt-4 text-center">
          <Avatar
            icon={<PieChart strokeWidth={1.75} />}
            tone="brand"
            size="lg"
            className="mb-3"
          />
          <p className="text-sm font-semibold text-ink-primary">
            Chưa có ngân sách cho kỳ hiện tại
          </p>
          <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-ink-secondary">
            {otherActiveCount > 0
              ? `Bạn có ${otherActiveCount} kỳ ngân sách ở giai đoạn khác, chưa bao phủ hôm nay.`
              : "Thiết lập hạn mức chi tiêu theo tháng để nhận cảnh báo sớm."}
          </p>
          <Link
            to="/budgets"
            className="mt-4 inline-flex h-9 items-center justify-center rounded-full bg-brand-100 px-4 text-[13px] font-semibold text-brand-700 transition-colors hover:bg-brand-200/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            Thiết lập ngân sách
          </Link>
        </div>
      ) : (
        <div className="space-y-6 px-6 pb-6 pt-2">
          {/* Điểm nhấn trung tâm: RadialGauge tổng ngân sách */}
          <div className="flex flex-col items-center rounded-2xl bg-shell px-4 py-5 text-center">
            <RadialGauge
              value={overallPercent}
              label="hạn mức"
              status={overallState.gaugeStatus}
              size={152}
            />

            <p className="mt-3 text-sm font-semibold text-ink-primary tabular-nums">
              Đã chi {formatMoney(progress.total_spent, currency)}{" "}
              <span className="font-normal text-ink-muted">
                / {formatMoney(progress.total_limit, currency)}
              </span>
            </p>

            <div className="mt-2">
              <Badge variant={overallState.badgeVariant} icon={overallState.icon}>
                {overallState.label}
              </Badge>
            </div>
          </div>

          {/* Danh sách từng danh mục */}
          {sortedCategories.length === 0 ? (
            <div className="rounded-2xl bg-shell/80 px-4 py-4 text-center">
              <p className="text-[13px] text-ink-secondary">
                Kỳ này chưa phân bổ hạn mức chi tiết theo danh mục.
              </p>
              <Link
                to="/budgets"
                className="mt-2 inline-block text-xs font-semibold text-brand-700 hover:underline"
              >
                Phân bổ tại trang Ngân sách
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {sortedCategories.map((cat) => {
                const pct = Number(cat.percent_used ?? 0);
                const state = resolveBudgetState({
                  isExceeded: Boolean(cat.is_exceeded),
                  isWarning: Boolean(cat.is_warning),
                  percentNum: pct,
                });

                return (
                  <li key={cat.category_id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium text-ink-primary">
                          {cat.category_name}
                        </span>
                        <Badge variant={state.badgeVariant} icon={state.icon}>
                          {state.label}
                        </Badge>
                      </div>

                      <span
                        className={`shrink-0 text-xs font-semibold tabular-nums ${state.percentClass}`}
                      >
                        {pct.toFixed(1)}%
                      </span>
                    </div>

                    <ProgressBar
                      value={pct}
                      status={state.barStatus}
                      ariaLabel={`Ngân sách danh mục ${cat.category_name}`}
                    />

                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-ink-muted tabular-nums">
                      <span>
                        {formatMoney(cat.spent_amount, currency)} /{" "}
                        {formatMoney(cat.limit_amount, currency)}
                      </span>
                      <span>
                        Còn lại {formatMoney(cat.remaining_amount, currency)}
                      </span>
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
