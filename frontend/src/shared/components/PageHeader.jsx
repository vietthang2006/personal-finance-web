export default function PageHeader({
  title,
  subtitle,
  actions = null,
  tabs = null,
  meta = null,
  className = "",
}) {
  return (
    <header className={["space-y-3", className].filter(Boolean).join(" ")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-page-title text-ink-primary">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-[13.5px] leading-snug text-ink-muted">
              {subtitle}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>

      {(tabs || meta) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {tabs && <div className="min-w-0">{tabs}</div>}
          {meta && <div className="shrink-0">{meta}</div>}
        </div>
      )}
    </header>
  );
}
