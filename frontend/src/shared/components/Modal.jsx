import { useEffect } from "react";
import { X } from "lucide-react";

const maxWidths = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-3xl",
};

export default function Modal({
  title,
  subtitle,
  titleId,
  size = "md",
  onClose,
  disableClose = false,
  children,
}) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape" && !disableClose && onClose) {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [disableClose, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className={[
          "animate-modal-enter flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[28px] bg-shell shadow-shell",
          maxWidths[size] ?? maxWidths.md,
        ].join(" ")}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border-soft px-6 py-5">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-lg font-semibold tracking-[-0.01em] text-ink-primary"
            >
              {title}
            </h2>
            {subtitle && (
              <div className="mt-1 text-[13px] text-ink-secondary">{subtitle}</div>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={disableClose}
              className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface text-ink-secondary transition-colors duration-200 hover:bg-brand-50 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Đóng"
            >
              <X className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="overflow-y-auto overscroll-contain px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
