import { memo } from "react";
import { Link } from "react-router-dom";
import { FileUp, Plus } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDateTime } from "@/shared/lib/formatDate";

const DashboardHeader = memo(function DashboardHeader({
  displayName,
  lastUpdatedAt,
  isSyncing,
  hasTransactionRoute = true,
  stagedBatchCount = 0,
  stagedValidRows = 0,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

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

        {hasTransactionRoute ? (
          <div className="flex items-center gap-2">
            <Link
              to="/transactions"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-brand-gradient px-5 text-sm font-semibold text-white shadow-glow transition-[background-color,box-shadow,transform] duration-200 hover:bg-brand-gradient-hover hover:shadow-[0_12px_28px_-8px_rgb(108_92_231_/_0.65)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
              <span>{isEn ? "Add transaction" : "Ghi giao dịch"}</span>
            </Link>
          </div>
        ) : null}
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
