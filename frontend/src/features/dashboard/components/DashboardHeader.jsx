import { memo } from "react";
import { Link } from "react-router-dom";
import { Calendar, ChevronLeft, ChevronRight, FileUp, Plus } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDateTime } from "@/shared/lib/formatDate";

function shiftMonth(monthStr, delta) {
  const m = /^(\d{4})-(\d{2})$/.exec(monthStr || "");
  if (!m) return monthStr;
  const date = new Date(Number(m[1]), Number(m[2]) - 1 + delta, 1);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function formatMonthDisplay(monthStr, isEn) {
  const m = /^(\d{4})-(\d{2})$/.exec(monthStr || "");
  if (!m) return monthStr || "";
  const year = Number(m[1]);
  const monthNum = Number(m[2]);
  if (isEn) {
    const date = new Date(year, monthNum - 1, 1);
    return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  }
  return `Tháng ${String(monthNum).padStart(2, "0")}/${year}`;
}

const DashboardHeader = memo(function DashboardHeader({
  displayName,
  lastUpdatedAt,
  isSyncing,
  hasTransactionRoute = true,
  stagedBatchCount = 0,
  stagedValidRows = 0,
  selectedMonth,
  currentMonth,
  onMonthChange,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const effectiveMonth = selectedMonth || currentMonth;
  const isCurrentMonth = !selectedMonth || selectedMonth === currentMonth;
  const canGoNext = Boolean(effectiveMonth && currentMonth && effectiveMonth < currentMonth);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-ink-primary sm:text-[32px]">
            {displayName
              ? isEn
                ? `Hello, ${displayName}`
                : `Xin chào, ${displayName}`
              : isEn
                ? "Financial Overview"
                : "Tổng quan tài chính"}
          </h1>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-muted">
            <span>
              {isEn
                ? "Track wallet balances, cashflow, budgets, and savings goals."
                : "Theo dõi số dư ví, dòng tiền, ngân sách và mục tiêu tiết kiệm."}
            </span>

            {isSyncing ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700"
              >
                <span
                  className="size-1.5 animate-pulse rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                <span>{isEn ? "Updating…" : "Đang cập nhật…"}</span>
              </span>
            ) : lastUpdatedAt > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted tabular-nums">
                <span className="size-1.5 rounded-full bg-income" aria-hidden="true" />
                <span>
                  {isEn ? "Updated" : "Cập nhật"} {formatDateTime(lastUpdatedAt)}
                </span>
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {effectiveMonth && onMonthChange ? (
            <div
              className="inline-flex h-10 items-center gap-1 rounded-full border border-border-soft bg-shell px-1.5 shadow-2xs"
              aria-label={isEn ? "Select month" : "Chọn tháng xem báo cáo"}
            >
              <button
                type="button"
                onClick={() => onMonthChange(shiftMonth(effectiveMonth, -1))}
                aria-label={isEn ? "Previous month" : "Tháng trước"}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
              </button>

              <span className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-ink-primary tabular-nums">
                <Calendar className="size-3.5 text-brand-700" strokeWidth={1.85} aria-hidden="true" />
                <span>{formatMonthDisplay(effectiveMonth, isEn)}</span>
              </span>

              <button
                type="button"
                disabled={!canGoNext}
                onClick={() => {
                  const next = shiftMonth(effectiveMonth, 1);
                  onMonthChange(next >= currentMonth ? null : next);
                }}
                aria-label={isEn ? "Next month" : "Tháng sau"}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-brand-50 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
              </button>

              {!isCurrentMonth && (
                <button
                  type="button"
                  onClick={() => onMonthChange(null)}
                  className="ml-0.5 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 transition-colors hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  {isEn ? "Current" : "Hiện tại"}
                </button>
              )}
            </div>
          ) : null}

          {hasTransactionRoute ? (
            <Link
              to="/transactions"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-brand-gradient px-5 text-sm font-semibold text-white shadow-glow transition-[background-color,box-shadow,transform] duration-200 hover:bg-brand-gradient-hover hover:shadow-[0_12px_28px_-8px_rgb(108_92_231_/_0.65)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
              <span>{isEn ? "Add transaction" : "Ghi giao dịch"}</span>
            </Link>
          ) : null}
        </div>
      </header>

      {stagedBatchCount > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warning-bg px-4 py-3.5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-shell/85 text-warning"
              aria-hidden="true"
            >
              <FileUp className="size-4" strokeWidth={1.75} />
            </span>
            <p className="text-[13px] leading-snug text-ink-primary">
              <strong className="font-semibold text-warning">
                {isEn ? "Pending statements:" : "Sao kê chờ duyệt:"}
              </strong>{" "}
              {isEn ? "You have " : "Bạn có "}
              <span className="font-semibold tabular-nums">{stagedBatchCount}</span>{" "}
              {isEn ? "unconfirmed statement batches" : "lô sao kê chưa xác nhận"}
              {stagedValidRows > 0 ? (
                <>
                  {" "}
                  (
                  <span className="font-semibold tabular-nums">
                    {stagedValidRows}
                  </span>{" "}
                  {isEn ? "valid rows" : "dòng hợp lệ"})
                </>
              ) : null}
              .
            </p>
          </div>

          <Link
            to="/imports"
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-shell px-4 text-xs font-semibold text-ink-primary shadow-2xs transition-colors duration-200 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            {isEn ? "Review statements" : "Duyệt sao kê"}
          </Link>
        </div>
      ) : null}
    </div>
  );
});

export default DashboardHeader;
