export default function PageHeader({
  title,
  subtitle,
  actions = null,
  tabs = null,
  meta = null,
  className = "",
}) {
  return (
    <header className={["space-y-4", className].filter(Boolean).join(" ")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.01em] text-ink-primary sm:text-[34px]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
              {subtitle}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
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
