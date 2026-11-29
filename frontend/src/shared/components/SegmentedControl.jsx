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
        "inline-flex max-w-full flex-wrap items-center gap-1 rounded-full bg-brand-50 p-1",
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
              "inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium",
              "transition-[background-color,color,box-shadow] duration-200",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
              btnSize,
              active
                ? "bg-brand-600 text-white shadow-xs"
                : "text-ink-secondary hover:bg-shell/80 hover:text-ink-primary",
            ].join(" ")}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={[
                  "rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-brand-100/80 text-brand-700",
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
