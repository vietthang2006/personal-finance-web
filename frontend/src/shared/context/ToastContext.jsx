/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, RotateCcw, X, XCircle } from "lucide-react";

const ToastContext = createContext({
  pushToast: () => {},
  dismissToast: () => {},
});

const VARIANT_META = {
  success: {
    Icon: CheckCircle2,
    border: "border-income-border",
    accent: "text-income",
    bar: "bg-income",
  },
  error: {
    Icon: XCircle,
    border: "border-danger-border",
    accent: "text-danger",
    bar: "bg-danger",
  },
  warning: {
    Icon: AlertTriangle,
    border: "border-warning-border",
    accent: "text-warning",
    bar: "bg-warning",
  },
  info: {
    Icon: Info,
    border: "border-info-border",
    accent: "text-info",
    bar: "bg-info",
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    ({
      message,
      description,
      variant = "info",
      duration = 4500,
      undoLabel,
      onUndo,
    }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const actualDuration = onUndo ? Math.max(duration, 8000) : duration;
      setToasts((prev) => [
        ...prev.slice(-3),
        { id, message, description, variant, duration: actualDuration, undoLabel, onUndo },
      ]);
      const timer = setTimeout(() => {
        dismissToast(id);
      }, actualDuration);
      timersRef.current.set(id, timer);
      return id;
    },
    [dismissToast]
  );

  const value = useMemo(
    () => ({ pushToast, dismissToast }),
    [pushToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2.5 lg:bottom-5"
      >
        {toasts.map((toast) => {
          const meta = VARIANT_META[toast.variant] ?? VARIANT_META.info;
          const Icon = meta.Icon;
          return (
            <div
              key={toast.id}
              role="status"
              className={[
                "glass-panel pointer-events-auto relative overflow-hidden rounded-[14px] border px-4 py-3 shadow-shell animate-modal-enter",
                meta.border,
              ].join(" ")}
            >
              <div className="flex items-start gap-3">
                <Icon
                  className={["mt-0.5 size-4 shrink-0", meta.accent].join(" ")}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-ink-primary">
                    {toast.message}
                  </p>
                  {toast.description && (
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {toast.description}
                    </p>
                  )}
                </div>
                {toast.onUndo && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onUndo();
                      dismissToast(toast.id);
                    }}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[8px] border border-brand-border bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand transition-colors hover:bg-brand-100"
                  >
                    <RotateCcw className="size-3" strokeWidth={2} aria-hidden="true" />
                    <span>{toast.undoLabel || "Undo"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Close notification"
                  className="shrink-0 cursor-pointer rounded-[8px] p-1 text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-primary"
                >
                  <X className="size-3.5" strokeWidth={2} />
                </button>
              </div>
              <span
                aria-hidden="true"
                style={{
                  animation: `toast-progress ${toast.duration}ms linear forwards`,
                  transformOrigin: "left",
                }}
                className={[
                  "absolute right-0 bottom-0 left-0 h-[2px] opacity-70",
                  meta.bar,
                ].join(" ")}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
