import { forwardRef, useId } from "react";

const Input = forwardRef(function Input(
  { label, error, id, className = "", containerClassName = "mb-4", ...props },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;

  return (
    <div className={[containerClassName, "flex flex-col gap-1.5"].filter(Boolean).join(" ")}>
      {label && (
        <label htmlFor={inputId} className="text-[13px] font-medium text-ink-primary">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        className={[
          "h-9 w-full rounded-lg border bg-surface px-3 py-1.5 text-sm text-ink-primary transition-colors",
          "placeholder:text-ink-muted",
          "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15",
          "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted",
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
      />
      {error && (
        <small id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </small>
      )}
    </div>
  );
});

export default Input;
