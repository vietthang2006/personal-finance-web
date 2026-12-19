import { memo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileUp,
  ReceiptText,
  SlidersHorizontal,
} from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDateTime, formatMonthLabel } from "@/shared/lib/formatDate";

function shiftMonth(monthStr, delta) {
  const m = /^(\d{4})-(\d{2})$/.exec(monthStr || "");
  if (!m) return monthStr;
  const date = new Date(Number(m[1]), Number(m[2]) - 1 + delta, 1);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

const DashboardHeader = memo(function DashboardHeader({
  displayName,
  lastUpdatedAt,
  isSyncing,
  stagedBatchCount = 0,
  stagedValidRows = 0,
  selectedMonth,
  currentMonth,
  onMonthChange,
  onOpenCustomize,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const effectiveMonth = selectedMonth || currentMonth;
  const isCurrentMonth = !selectedMonth || selectedMonth === currentMonth;
  const canGoNext = Boolean(effectiveMonth && currentMonth && effectiveMonth < currentMonth);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">
            {isEn ? "FINANCIAL OVERVIEW" : "TỔNG QUAN TÀI CHÍNH"}
          </p>
          <h1 className="font-display mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink-primary sm:text-[34px]">
            {displayName
              ? isEn
                ? `Welcome back, ${displayName}`
                : `Xin chào, ${displayName}`
              : isEn
                ? "Calm Wealth Overview"
                : "Tổng quan tài chính"}
          </h1>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-secondary">
            {isSyncing ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand"
              >
                <span className="size-1.5 animate-pulse rounded-full bg-brand" aria-hidden="true" />
                <span>{isEn ? "Syncing live data…" : "Đang đồng bộ dữ liệu…"}</span>
              </span>
            ) : lastUpdatedAt > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted tabular-nums">
                <span className="size-1.5 rounded-full bg-income" aria-hidden="true" />
                <span>
                  {isEn ? "Updated" : "Cập nhật"} {formatDateTime(lastUpdatedAt, lang)}
                </span>
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period selector */}
          {effectiveMonth && onMonthChange ? (
            <div
              className="inline-flex h-10 items-center gap-1 rounded-[12px] border border-border bg-surface-1 px-1.5 shadow-2xs"
              aria-label={isEn ? "Select month" : "Chọn tháng xem báo cáo"}
            >
              <button
                type="button"
                onClick={() => onMonthChange(shiftMonth(effectiveMonth, -1))}
                aria-label={isEn ? "Previous month" : "Tháng trước"}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[8px] text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink-primary"
              >
                <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
              </button>

              <span className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-ink-primary tabular-nums">
                <Calendar className="size-3.5 text-brand" strokeWidth={1.85} aria-hidden="true" />
                <span>{formatMonthLabel(effectiveMonth, lang)}</span>
              </span>

              <button
                type="button"
                disabled={!canGoNext}
                onClick={() => {
                  const next = shiftMonth(effectiveMonth, 1);
                  onMonthChange(next >= currentMonth ? null : next);
                }}
                aria-label={isEn ? "Next month" : "Tháng sau"}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[8px] text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
              </button>

              {!isCurrentMonth && (
                <button
                  type="button"
                  onClick={() => onMonthChange(null)}
                  className="ml-0.5 cursor-pointer rounded-[8px] bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand transition-colors hover:bg-brand-100"
                >
                  {isEn ? "Current" : "Hiện tại"}
                </button>
              )}
            </div>
          ) : null}

          {/* Secondary quick actions (Primary "+ Thêm giao dịch" lives once in Topbar) */}
          <div className="hidden items-center gap-2 xl:flex">
            <Link
              to="/transactions?tab=transfers&action=new-transfer"
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-border bg-surface-1 px-3.5 text-[13px] font-semibold text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover"
            >
              <ArrowLeftRight className="size-3.5 text-ink-muted" strokeWidth={2} />
              <span>{isEn ? "Transfer" : "Chuyển tiền"}</span>
            </Link>
            <Link
              to="/imports"
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-border bg-surface-1 px-3.5 text-[13px] font-semibold text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover"
            >
              <FileUp className="size-3.5 text-ink-muted" strokeWidth={2} />
              <span>{isEn ? "Import statements" : "Nhập sao kê"}</span>
            </Link>
          </div>

          {onOpenCustomize && (
            <button
              type="button"
              onClick={onOpenCustomize}
              aria-label={isEn ? "Customize dashboard widgets" : "Tùy chỉnh bố cục tổng quan"}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-border bg-surface-1 px-3.5 text-[13px] font-semibold text-ink-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
            >
              <SlidersHorizontal className="size-3.5" strokeWidth={2} aria-hidden="true" />
              <span className="hidden sm:inline">{isEn ? "Customize" : "Tùy chỉnh"}</span>
            </button>
          )}
        </div>
      </header>

      {/* Compact mobile/tablet quick-creation strip */}
      <nav
        aria-label={isEn ? "Quick financial actions" : "Tác vụ tạo mới nhanh"}
        className="grid grid-cols-3 gap-2 xl:hidden"
      >
        {[
          { to: "/transactions?action=new", icon: ReceiptText, label: isEn ? "Add transaction" : "Thêm giao dịch" },
          { to: "/transactions?tab=transfers&action=new-transfer", icon: ArrowLeftRight, label: isEn ? "Transfer" : "Chuyển tiền" },
          { to: "/imports", icon: FileUp, label: isEn ? "Import" : "Nhập sao kê" },
        ].map((act) => {
          const Icon = act.icon;
          return (
            <Link
              key={act.to}
              to={act.to}
              className="flex items-center justify-center gap-2 rounded-[12px] border border-border bg-surface-1 px-3 py-2.5 text-xs font-semibold text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover"
            >
              <Icon className="size-3.5 text-brand" strokeWidth={2} />
              <span className="truncate">{act.label}</span>
            </Link>
          );
        })}
      </nav>

      {stagedBatchCount > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-warning-border bg-warning-bg px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-warning-border bg-surface-1 text-warning"
              aria-hidden="true"
            >
              <FileUp className="size-4" strokeWidth={1.85} />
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
                  (<span className="font-semibold tabular-nums">{stagedValidRows}</span>{" "}
                  {isEn ? "valid rows" : "dòng hợp lệ"})
                </>
              ) : null}
              .
            </p>
          </div>

          <Link
            to="/imports"
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface-1 px-3.5 text-xs font-semibold text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover"
          >
            {isEn ? "Review statements" : "Duyệt sao kê"}
          </Link>
        </div>
      ) : null}
    </div>
  );
});

export default DashboardHeader;
