export default function SegmentedControl({
  options = [],
  value,
  onChange,
  ariaLabel,
  size = "md",
  className = "",
}) {
  const btnSize =
    size === "sm"
      ? "h-8 px-3 text-xs"
      : "h-9 px-4 text-[13px]";

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={[
        "inline-flex max-w-full flex-wrap items-center gap-1 rounded-[12px] border border-border bg-surface-2 p-1",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={[
              "inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px]",
              "transition-[background-color,color,box-shadow,border-color,transform] duration-150 active:scale-[0.98]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
              btnSize,
              active
                ? "bg-surface-1 font-semibold text-ink-primary shadow-2xs ring-1 ring-border"
                : opt.muted
                  ? "font-medium text-ink-muted/60 hover:bg-surface-hover/70 hover:text-ink-secondary"
                  : "font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
            ].join(" ")}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={[
                  "rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none",
                  active
                    ? "bg-brand-soft text-brand"
                    : "bg-surface-3 text-ink-muted",
                ].join(" ")}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
