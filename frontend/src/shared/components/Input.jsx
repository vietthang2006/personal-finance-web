import { forwardRef, useId } from "react";
import { AlertCircle } from "lucide-react";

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
          "h-11 w-full rounded-[14px] border bg-surface px-3.5 py-2 text-sm text-ink-primary",
          "transition-[background-color,border-color,box-shadow] duration-200",
          "placeholder:text-ink-muted",
          "focus:bg-shell focus:border-brand-600 focus:outline-none focus:ring-3 focus:ring-brand-600/15",
          "disabled:cursor-not-allowed disabled:bg-brand-50/70 disabled:text-ink-muted",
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
      />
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
