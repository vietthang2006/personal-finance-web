import { useI18n } from "@/shared/i18n/i18nContext";

const variants = {
  primary:
    "border-transparent bg-brand text-[var(--color-brand-ink)] hover:bg-brand-hover active:scale-[0.98]",
  secondary:
    "border-border bg-surface-2 text-ink-primary hover:border-border-strong hover:bg-surface-hover active:scale-[0.98]",
  ghost:
    "border-transparent bg-transparent text-ink-secondary hover:bg-surface-hover hover:text-ink-primary active:scale-[0.98]",
  danger:
    "border-danger-border/50 bg-danger text-white shadow-xs hover:bg-danger-hover active:scale-[0.98]",
  "danger-subtle":
    "border-danger-border bg-danger-bg text-danger hover:bg-danger-border/35 active:scale-[0.98]",
};

const sizes = {
  sm: "h-8 px-3.5 text-[13px] font-semibold gap-1.5",
  md: "h-10 px-4.5 text-sm font-semibold gap-2",
  lg: "h-12 px-6 text-sm font-semibold gap-2.5",
};

export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  block = false,
  type = "button",
  disabled,
  className = "",
  children,
  ...props
}) {
  const { lang } = useI18n();
  const loadingText = lang === "en" ? "Processing…" : "Đang xử lý…";
  const cls = [
    "inline-flex cursor-pointer items-center justify-center rounded-[10px] border whitespace-nowrap",
    "transition-[background-color,border-color,box-shadow,color,transform,filter] duration-150",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
    "disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:active:scale-100",
    variants[variant] ?? variants.primary,
    sizes[size] ?? sizes.md,
    block && "w-full",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={cls}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <span
          className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {loading ? loadingText : children}
    </button>
  );
}
