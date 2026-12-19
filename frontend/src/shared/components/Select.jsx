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
      ? "h-8.5 rounded-[9px] pl-3 pr-8 text-[12.5px]"
      : "h-10 rounded-[10px] pl-3 pr-9 text-[13.5px]";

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
            "w-full appearance-none border bg-surface-2 text-ink-primary",
            "transition-[background-color,border-color,box-shadow] duration-150",
            "focus:bg-surface-1 focus:border-border-focus focus:outline-none focus:ring-2 focus:ring-brand/20",
            "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted",
            sizeClass,
            error
              ? "border-danger bg-danger-bg/30 focus:border-danger focus:ring-danger/20"
              : "border-border hover:border-border-strong",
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
