import { forwardRef, useId } from "react";
import { AlertCircle, ChevronDown } from "lucide-react";

const Select = forwardRef(function Select(
  {
    label,
    error,
    id,
    size = "md",
    className = "",
    containerClassName = "",
    children,
    ...props
  },
  ref
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const errorId = `${selectId}-error`;

  const sizeClass =
    size === "sm"
      ? "h-9 rounded-full pl-3.5 pr-9 text-[13px]"
      : "h-11 rounded-[14px] pl-3.5 pr-10 text-sm";

  return (
    <div className={[containerClassName, "flex flex-col gap-1.5"].filter(Boolean).join(" ")}>
      {label && (
        <label
          htmlFor={selectId}
          className={
            size === "sm"
              ? "text-xs font-medium text-ink-secondary"
              : "text-[13px] font-medium text-ink-primary"
          }
        >
          {label}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          className={[
            "w-full appearance-none border bg-surface text-ink-primary",
            "transition-[background-color,border-color,box-shadow] duration-200",
            "focus:bg-shell focus:border-brand-600 focus:outline-none focus:ring-3 focus:ring-brand-600/15",
            "disabled:cursor-not-allowed disabled:bg-brand-50/70 disabled:text-ink-muted",
            sizeClass,
            error
              ? "border-danger bg-danger-bg/30 focus:border-danger focus:ring-danger/15"
              : "border-border-strong/70 hover:border-brand-200",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </div>
      {error && (
        <small id={errorId} role="alert" className="inline-flex items-center gap-1.5 text-xs font-medium text-danger">
          <AlertCircle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{error}</span>
        </small>
      )}
    </div>
  );
});

export default Select;
