import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/**
 * Slide-over Drawer (right on desktop, bottom sheet on mobile when side="bottom").
 */
export default function Drawer({
  open = true,
  title,
  subtitle,
  side = "right", // "right" | "bottom"
  size = "md", // "sm" | "md" | "lg"
  onClose,
  children,
}) {
  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === "Escape" && onClose) onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widthCls =
    size === "sm"
      ? "sm:max-w-md"
      : size === "lg"
        ? "sm:max-w-2xl"
        : "sm:max-w-lg";

  const isBottom = side === "bottom";

  return createPortal(
    <div
      className={[
        "fixed inset-0 z-50 flex bg-overlay backdrop-blur-md",
        isBottom ? "items-end justify-center" : "justify-end",
      ].join(" ")}
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={[
          "glass-panel flex flex-col border-border-strong/70 bg-surface-1 shadow-shell",
          isBottom
            ? "animate-sheet-enter max-h-[88vh] w-full max-w-xl rounded-t-[24px] border-t pb-safe"
            : `animate-drawer-enter h-full w-full border-l ${widthCls}`,
        ].join(" ")}
      >
        {isBottom && (
          <div className="flex justify-center pt-2.5 pb-1">
            <span className="h-1 w-10 rounded-full bg-border-strong" aria-hidden="true" />
          </div>
        )}
        <div className="flex items-start justify-between gap-4 border-b border-border-soft px-6 py-4">
          <div className="min-w-0">
            {title && (
              <h2 className="truncate text-lg font-semibold tracking-[-0.01em] text-ink-primary">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-[13px] text-ink-secondary">{subtitle}</p>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-border bg-surface-2 text-ink-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink-primary"
            >
              <X className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
