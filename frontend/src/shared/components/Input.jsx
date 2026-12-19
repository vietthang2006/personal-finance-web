import { forwardRef, useId } from "react";
import { AlertCircle } from "lucide-react";

const Input = forwardRef(function Input(
  { label, hint, error, id, className = "", containerClassName = "mb-4", ...props },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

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
          "h-10 w-full rounded-[10px] border bg-surface-2 px-3 py-2 text-[13.5px] text-ink-primary",
          "transition-[background-color,border-color,box-shadow] duration-150",
          "placeholder:text-ink-muted",
          "focus:bg-surface-1 focus:border-border-focus focus:outline-none focus:ring-2 focus:ring-brand/20",
          "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted",
          error
            ? "border-danger bg-danger-bg/30 focus:border-danger focus:ring-danger/20"
            : "border-border hover:border-border-strong",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        {...props}
      />
      {hint && !error && (
        <small id={hintId} className="text-xs text-ink-muted">
          {hint}
        </small>
      )}
      {error && (
        <small id={errorId} role="alert" className="inline-flex items-center gap-1.5 text-xs font-medium text-danger">
          <AlertCircle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{error}</span>
        </small>
      )}
    </div>
  );
});

export default Input;
