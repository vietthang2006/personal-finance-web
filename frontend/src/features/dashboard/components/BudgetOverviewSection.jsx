import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Check, PieChart, XCircle } from "lucide-react";
import { Avatar, Badge, ProgressBar, RadialGauge } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import {
  BASE_ENTITY_CURRENCY,
  convertAmountDecimal,
  useEntityFxRate,
} from "@/shared/lib/fxConversion";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

function resolveBudgetState({
  isExceeded,
  isWarning,
  percentNum,
  hasCategories = true,
  isEn,
}) {
  if (!hasCategories) {
    return {
      label: isEn ? "Not configured" : "Chưa thiết lập",
      badgeVariant: "neutral",
      barStatus: "brand",
      gaugeStatus: "neutral",
      percentClass: "text-ink-muted",
      icon: null,
    };
  }
  if (isExceeded || percentNum >= 100) {
    return {
      label: isEn ? "Exceeded" : "Đã vượt",
      badgeVariant: "danger",
      barStatus: "danger",
      gaugeStatus: "danger",
      percentClass: "text-danger",
      icon: <XCircle strokeWidth={2} />,
    };
  }
  if (isWarning || percentNum >= 80) {
    return {
      label: isEn ? "Near limit" : "Sắp chạm hạn mức",
      badgeVariant: "warning",
      barStatus: "warning",
      gaugeStatus: "warning",
      percentClass: "text-warning",
      icon: <AlertTriangle strokeWidth={2} />,
    };
  }
  return {
    label: isEn ? "On track" : "Ổn",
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
    hasCategories: sortedCategories.length > 0,
    isEn,
  });

  return (
    <SectionCard
      title={isEn ? "This Month's Budget" : "Ngân sách tháng này"}
      subtitle={
        budget && hasValidProgress
          ? `${progress.name} · ${formatDate(progress.start_date)} – ${formatDate(progress.end_date)}`
          : isEn
            ? "Monitor spending against your limit"
            : "Theo dõi mức chi tiêu so với hạn mức"
      }
      actionLabel={isEn ? "Manage" : "Quản lý"}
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
            {isEn ? "No budget for the current period" : "Chưa có ngân sách cho kỳ hiện tại"}
          </p>
          <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-ink-secondary">
            {otherActiveCount > 0
              ? isEn
                ? `You have ${otherActiveCount} budget period(s) for other dates not covering today.`
                : `Bạn có ${otherActiveCount} kỳ ngân sách ở giai đoạn khác, chưa bao phủ hôm nay.`
              : isEn
                ? "Set monthly spending limits to receive early alerts."
                : "Thiết lập hạn mức chi tiêu theo tháng để nhận cảnh báo sớm."}
          </p>
          <Link
            to="/budgets"
            className="mt-4 inline-flex h-9 items-center justify-center rounded-[10px] border border-border bg-brand-100 px-4 text-[13px] font-semibold text-brand-700 transition-colors hover:border-border-strong hover:bg-brand-200/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
          >
            {isEn ? "Set up budget" : "Thiết lập ngân sách"}
          </Link>
        </div>
      ) : (
        <div className="space-y-6 px-6 pb-6 pt-2">
          {/* Điểm nhấn trung tâm: RadialGauge tổng ngân sách */}
          <div className="flex flex-col items-center rounded-[12px] border border-border-soft bg-surface-2/70 px-4 py-5 text-center">
            <RadialGauge
              value={overallPercent}
              label={isEn ? "limit" : "hạn mức"}
              status={overallState.gaugeStatus}
              size={152}
            />

            <p className="mt-3 text-sm font-semibold text-ink-primary tabular-nums">
              {isEn ? "Spent" : "Đã chi"} {canConvert ? "≈ " : ""}
              {formatConverted(progress.total_spent)}{" "}
              <span className="font-normal text-ink-muted">
                / {formatConverted(progress.total_limit)}
              </span>
            </p>
            {canConvert && (
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {isEn ? "Orig:" : "Gốc:"}{" "}
                {formatMoney(progress.total_spent, originalCurrency)} /{" "}
                {formatMoney(progress.total_limit, originalCurrency)}
              </p>
            )}

            <div className="mt-2">
              <Badge variant={overallState.badgeVariant} icon={overallState.icon}>
                {overallState.label}
              </Badge>
            </div>
          </div>

          {/* Danh sách từng danh mục */}
          {sortedCategories.length === 0 ? (
            <div className="rounded-[12px] border border-border-soft bg-surface-2/70 px-4 py-4 text-center">
              <p className="text-[13px] text-ink-secondary">
                {isEn
                  ? "No category limits allocated for this period yet."
                  : "Kỳ này chưa phân bổ hạn mức chi tiết theo danh mục."}
              </p>
              <Link
                to="/budgets"
                className="mt-2 inline-block text-xs font-semibold text-brand-700 hover:underline"
              >
                {isEn ? "Allocate in Budgets" : "Phân bổ tại trang Ngân sách"}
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
                  isEn,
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
                      ariaLabel={`${cat.category_name}`}
                    />

                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-ink-muted tabular-nums">
                      <span>
                        {formatConverted(cat.spent_amount)} /{" "}
                        {formatConverted(cat.limit_amount)}
                        {canConvert && (
                          <span className="ml-1 text-[11px]">
                            ({formatMoney(cat.spent_amount, originalCurrency)} /{" "}
                            {formatMoney(cat.limit_amount, originalCurrency)})
                          </span>
                        )}
                      </span>
                      <span>
                        {isEn ? "Left" : "Còn lại"} {formatConverted(cat.remaining_amount)}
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
