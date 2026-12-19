import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";

/**
 * Menu thao tác gọn `⋯` render qua Portal vào document.body để không bao giờ
 * bị cắt bởi `overflow-hidden` trên Card / Table / Drawer.
 */
export default function RowActionsMenu({
  items = [],
  ariaLabel = "Thao tác",
  align = "right",
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  function computeCoords() {
    const btn = buttonRef.current;
    if (!btn) return null;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 192;
    const left =
      align === "left"
        ? Math.max(8, rect.left)
        : Math.max(8, rect.right - menuWidth);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 180 && rect.top > 180;
    return {
      left,
      top: openUp ? undefined : rect.bottom + 6,
      bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
      width: menuWidth,
    };
  }

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(e) {
      if (
        buttonRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    }
    function handleEsc(e) {
      if (e.key === "Escape") setOpen(false);
    }
    function handleScrollOrResize() {
      setCoords(computeCoords());
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, align]);

  if (!items || items.length === 0) return null;

  return (
    <div
      className="relative inline-block text-left"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!open) {
            setCoords(computeCoords());
            setOpen(true);
          } else {
            setOpen(false);
          }
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={ariaLabel}
        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface text-ink-secondary transition-colors duration-150 hover:border-border-strong hover:bg-brand-50 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
      >
        <MoreHorizontal className="size-4" strokeWidth={2} aria-hidden="true" />
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: "fixed",
              left: `${coords.left}px`,
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              width: `${coords.width}px`,
              zIndex: 9999,
            }}
            className="glass-panel rounded-[12px] border border-border-strong p-1 shadow-shell animate-modal-enter"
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
          </div>,
          document.body
        )}
    </div>
  );
}
