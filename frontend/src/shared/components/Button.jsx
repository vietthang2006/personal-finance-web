const variants = {
  primary:
    "border-brand bg-brand text-white hover:border-brand-hover hover:bg-brand-hover",
  secondary:
    "border-border-strong bg-surface text-ink-primary hover:bg-surface-hover",
  ghost:
    "border-transparent bg-transparent text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
  danger:
    "border-danger bg-danger text-white hover:border-danger-hover hover:bg-danger-hover",
  "danger-subtle":
    "border-border bg-surface text-danger hover:border-danger-border hover:bg-danger-soft",
};

const sizes = {
  sm: "h-8 px-2.5 text-xs gap-1.5",
  md: "h-9 px-3.5 text-sm gap-2",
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
  const cls = [
    "inline-flex cursor-pointer items-center justify-center rounded-lg border font-medium whitespace-nowrap transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
    "disabled:cursor-not-allowed disabled:opacity-55",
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
      {loading ? "Đang xử lý..." : children}
    </button>
  );
}
