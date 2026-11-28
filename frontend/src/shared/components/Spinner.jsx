export default function Spinner({ label = "Đang tải..." }) {
  return (
    <div
      className="flex items-center justify-center gap-2.5 py-10 text-sm text-ink-secondary"
      role="status"
      aria-live="polite"
    >
      <span
        className="size-4 animate-spin rounded-full border-2 border-border-strong border-t-brand"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}
