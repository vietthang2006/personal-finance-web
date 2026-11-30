import { useI18n } from "@/shared/i18n/i18nContext";

const variants = {
  primary:
    "border-transparent bg-brand-gradient text-white shadow-glow hover:bg-brand-gradient-hover hover:shadow-[0_12px_28px_-8px_rgb(108_92_231_/_0.65)] active:scale-[0.99]",
  secondary:
    "border-transparent bg-brand-50 text-brand-700 hover:bg-brand-100 active:bg-brand-200/70",
  ghost:
    "border-transparent bg-transparent text-ink-secondary hover:bg-brand-50 hover:text-ink-primary",
  danger:
    "border-transparent bg-danger text-white shadow-xs hover:bg-danger-hover active:scale-[0.99]",
  "danger-subtle":
    "border-transparent bg-danger-bg text-danger hover:bg-danger-border/70",
};

const sizes = {
  sm: "h-8 px-3.5 text-[13px] font-semibold gap-1.5",
  md: "h-10 px-5 text-sm font-semibold gap-2",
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
    "inline-flex cursor-pointer items-center justify-center rounded-full border whitespace-nowrap",
    "transition-[background-color,box-shadow,color,transform] duration-200",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
    "disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none",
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
