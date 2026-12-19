import { X } from "lucide-react";

/**
 * Displays active filter chips with individual remove buttons and a clear-all action.
 */
export default function ActiveFilterBar({
  chips = [],
  onClearAll,
  clearLabel = "Xóa tất cả",
  className = "",
}) {
  if (!chips || chips.length === 0) return null;

  return (
    <div
      className={[
        "flex flex-wrap items-center gap-2 text-xs",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex items-center gap-1.5 rounded-full border border-brand-border bg-brand-soft px-3 py-1 font-medium text-brand-700"
        >
          {chip.prefix && (
            <span className="text-ink-muted">{chip.prefix}:</span>
          )}
          <span className="max-w-[180px] truncate">{chip.label}</span>
          {chip.onRemove && (
            <button
              type="button"
              onClick={chip.onRemove}
              aria-label={`Remove filter ${chip.label}`}
              className="ml-0.5 inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-brand-700/80 transition-colors hover:bg-brand-100 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-border-focus"
            >
              <X className="size-3" strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </span>
      ))}

      {onClearAll && chips.length > 1 && (
        <button
          type="button"
          onClick={onClearAll}
          className="cursor-pointer rounded-full px-2.5 py-1 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-border-focus"
        >
          {clearLabel}
        </button>
      )}
    </div>
  );
}
