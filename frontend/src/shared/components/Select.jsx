import { forwardRef, useId } from "react";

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
    size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-sm";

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
      <select
        ref={ref}
        id={selectId}
        className={[
          "w-full rounded-lg border bg-surface text-ink-primary transition-colors",
          "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15",
          "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted",
          sizeClass,
          error
            ? "border-danger focus:border-danger focus:ring-danger/15"
            : "border-border-strong hover:border-ink-muted/70",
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
      {error && (
        <small id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </small>
      )}
    </div>
  );
});

export default Select;
