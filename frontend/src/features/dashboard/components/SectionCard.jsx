import { Link } from "react-router-dom";
import { Button } from "@/shared/components";

const errorIcon = (
  <svg
    className="size-4 shrink-0 text-danger"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="8" cy="8" r="6" />
    <path d="M8 5v3.25M8 10.75h.01" />
  </svg>
);

export function SectionCard({ title, subtitle, actionLabel, actionTo, children }) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink-primary">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-ink-secondary">{subtitle}</p>
          ) : null}
        </div>

        {actionLabel && actionTo ? (
          <Link
            to={actionTo}
            className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-medium text-brand transition-colors hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {actionLabel}
          </Link>
        ) : null}
      </header>

      <div>{children}</div>
    </section>
  );
}

export function SectionErrorBlock({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 px-5 py-6"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="mt-0.5">{errorIcon}</span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-primary">
            Không tải được dữ liệu khu vực này
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {message || "Máy chủ chưa phản hồi hoặc kết nối bị gián đoạn."}
          </p>
        </div>
      </div>

      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Thử lại
        </Button>
      ) : null}
    </div>
  );
}
