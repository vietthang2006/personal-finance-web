import { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";

/**
 * Menu thao tác gọn `⋯` gom Edit / Receipts / Delete nhằm tránh lặp lại
 * hàng chục nút hành động nguy hiểm màu đỏ trên từng dòng/thẻ.
 */
export default function RowActionsMenu({
  items = [],
  ariaLabel = "Thao tác",
  align = "right",
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  if (!items || items.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className="relative inline-block text-left"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={ariaLabel}
        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface text-ink-secondary transition-colors duration-150 hover:border-border-strong hover:bg-brand-50 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
      >
        <MoreHorizontal className="size-4" strokeWidth={2} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className={[
            "glass-panel absolute z-30 mt-1.5 w-48 rounded-[12px] border border-border-strong p-1 shadow-shell animate-modal-enter",
            align === "left" ? "left-0" : "right-0",
          ].join(" ")}
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key || item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                title={item.title}
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className={[
                  "flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                  item.danger
                    ? "text-danger hover:bg-danger-bg"
                    : "text-ink-primary hover:bg-surface-hover",
                ].join(" ")}
              >
                {Icon && (
                  <Icon
                    className={[
                      "size-4 shrink-0",
                      item.danger ? "text-danger" : "text-ink-muted",
                    ].join(" ")}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
