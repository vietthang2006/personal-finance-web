import { memo } from "react";
import { Link } from "react-router-dom";
import { formatDateTime } from "@/shared/lib/formatDate";

const plusIcon = (
  <svg
    className="size-4 shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M8 3.25v9.5M3.25 8h9.5" />
  </svg>
);

const inboxAlertIcon = (
  <svg
    className="size-4 shrink-0 text-warning"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M2.5 9.5V4.75A1.25 1.25 0 0 1 3.75 3.5h8.5a1.25 1.25 0 0 1 1.25 1.25V9.5" />
    <path d="M2.5 9.5h3.25l1 1.5h2.5l1-1.5h3.25v2.75a1.25 1.25 0 0 1-1.25 1.25h-8.5a1.25 1.25 0 0 1-1.25-1.25V9.5Z" />
  </svg>
);

const DashboardHeader = memo(function DashboardHeader({
  displayName,
  lastUpdatedAt,
  isSyncing,
  hasTransactionRoute = true,
  stagedBatchCount = 0,
  stagedValidRows = 0,
}) {
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[26px] font-semibold tracking-tight text-ink-primary">
              Tổng quan
            </h1>

            {isSyncing ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs text-ink-secondary shadow-2xs"
              >
                <span
                  className="size-1.5 animate-pulse rounded-full bg-brand"
                  aria-hidden="true"
                />
                <span>Đang cập nhật</span>
              </span>
            ) : lastUpdatedAt > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs text-ink-secondary tabular-nums shadow-2xs">
                <span className="size-1.5 rounded-full bg-income" aria-hidden="true" />
                <span>Cập nhật {formatDateTime(lastUpdatedAt)}</span>
              </span>
            ) : null}
          </div>

          <p className="mt-1 max-w-2xl text-sm text-ink-secondary">
            {displayName
              ? `Xin chào, ${displayName}. Theo dõi nhanh số dư các ví, dòng tiền trong tháng, tiến độ ngân sách và mục tiêu tiết kiệm.`
              : "Theo dõi nhanh số dư các ví, dòng tiền trong tháng, tiến độ ngân sách và mục tiêu tiết kiệm."}
          </p>
        </div>

        {hasTransactionRoute ? (
          <div className="flex items-center gap-2">
            <Link
              to="/transactions"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-medium text-ink-primary shadow-2xs transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {plusIcon}
              <span>Ghi giao dịch</span>
            </Link>
          </div>
        ) : null}
      </header>

      {stagedBatchCount > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning-border bg-warning-soft px-4 py-3"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5">{inboxAlertIcon}</span>
            <p className="text-xs leading-relaxed text-ink-primary">
              <strong className="font-semibold text-warning">
                Cần xử lý sao kê:
              </strong>{" "}
              Bạn đang có{" "}
              <span className="font-semibold tabular-nums">{stagedBatchCount}</span>{" "}
              bảng sao kê chờ xác nhận
              {stagedValidRows > 0 ? (
                <>
                  {" "}
                  (gồm{" "}
                  <span className="font-semibold tabular-nums">
                    {stagedValidRows}
                  </span>{" "}
                  dòng hợp lệ chưa ghi sổ)
                </>
              ) : null}
              .
            </p>
          </div>

          <Link
            to="/imports"
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-warning-border bg-surface px-3 text-xs font-medium text-ink-primary transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Duyệt sao kê
          </Link>
        </div>
      ) : null}
    </div>
  );
});

export default DashboardHeader;
