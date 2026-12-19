import { useId, useState } from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function PasswordField({
  label,
  hint,
  error,
  id,
  className = "",
  containerClassName = "mb-4",
  ...props
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [visible, setVisible] = useState(false);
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
      <div className="relative">
        <input
          id={inputId}
          type={visible ? "text" : "password"}
          className={[
            "h-11 w-full rounded-[12px] border bg-surface-2 py-2 pl-3.5 pr-11 text-sm text-ink-primary",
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
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={
            visible
              ? isEn
                ? "Hide password"
                : "Ẩn mật khẩu"
              : isEn
                ? "Show password"
                : "Hiện mật khẩu"
          }
          aria-pressed={visible}
          className="absolute right-2.5 top-1/2 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[8px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-border-focus"
        >
          {visible ? (
            <EyeOff className="size-4" strokeWidth={1.85} aria-hidden="true" />
          ) : (
            <Eye className="size-4" strokeWidth={1.85} aria-hidden="true" />
          )}
        </button>
      </div>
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
}
