import { Link } from "react-router-dom";
import { AlertTriangle, ChevronRight, RotateCcw } from "lucide-react";
import { Button, Card } from "@/shared/components";

export function SectionCard({
  title,
  subtitle,
  actionLabel,
  actionTo,
  className = "",
  children,
}) {
  return (
    <Card as="section" tint="default" padding="none" className={className}>
      <header className="flex flex-wrap items-center justify-between gap-3 px-6 pt-6 pb-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-primary">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-[13px] text-ink-muted">{subtitle}</p>
          ) : null}
        </div>

        {actionLabel && actionTo ? (
          <Link
            to={actionTo}
            className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-brand-700 transition-colors duration-200 hover:bg-brand-100/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <span>{actionLabel}</span>
            <ChevronRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
          </Link>
        ) : null}
      </header>

      <div>{children}</div>
    </Card>
  );
}

export function SectionErrorBlock({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-4 px-6 pb-6 pt-2"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger"
          aria-hidden="true"
        >
          <AlertTriangle className="size-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-primary">
            Không tải được dữ liệu khu vực này
          </p>
          <p className="mt-0.5 text-[13px] text-ink-secondary">
            {message || "Máy chủ chưa phản hồi hoặc kết nối bị gián đoạn."}
          </p>
        </div>
      </div>

      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Thử lại</span>
        </Button>
      ) : null}
    </div>
  );
}
