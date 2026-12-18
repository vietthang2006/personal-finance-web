import { Link } from "react-router-dom";
import { AlertTriangle, ChevronRight, RotateCcw } from "lucide-react";
import { Button, Card } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

export function SectionCard({
  title,
  subtitle,
  actionLabel,
  actionTo,
  headerRight = null,
  className = "",
  children,
}) {
  return (
    <Card
      as="section"
      tint="raised"
      padding="none"
      className={["flex flex-col", className].filter(Boolean).join(" ")}
    >
      <header className="flex items-start justify-between gap-3 border-b border-border-soft bg-surface-subtle px-5 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold tracking-[-0.01em] text-ink-primary sm:text-lg">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 truncate text-xs text-ink-muted sm:text-[13px]">
              {subtitle}
            </p>
          ) : null}
        </div>

        {headerRight ? (
          <div className="shrink-0">{headerRight}</div>
        ) : actionLabel && actionTo ? (
          <Link
            to={actionTo}
            className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] border border-border bg-shell px-3 text-xs font-semibold text-brand-700 transition-colors duration-200 hover:border-border-strong hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
          >
            <span>{actionLabel}</span>
            <ChevronRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
          </Link>
        ) : null}
      </header>

      <div className="flex flex-1 flex-col pt-3">{children}</div>
    </Card>
  );
}

export function SectionErrorBlock({ message, onRetry }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-4 px-6 pb-6 pt-2"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-none border border-danger-border bg-danger-bg text-danger"
          aria-hidden="true"
        >
          <AlertTriangle className="size-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-primary">
            {isEn
              ? "Could not load this section"
              : "Không tải được dữ liệu khu vực này"}
          </p>
          <p className="mt-0.5 text-[13px] text-ink-secondary">
            {message ||
              (isEn
                ? "The server did not respond or the connection was interrupted."
                : "Máy chủ chưa phản hồi hoặc kết nối bị gián đoạn.")}
          </p>
        </div>
      </div>

      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{isEn ? "Retry" : "Thử lại"}</span>
        </Button>
      ) : null}
    </div>
  );
}
