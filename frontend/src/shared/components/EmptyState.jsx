export default function EmptyState({ text = "Chưa có dữ liệu", action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border-strong bg-surface px-6 py-12 text-center">
      <div
        className="flex size-9 items-center justify-center rounded-lg border border-border bg-surface-subtle text-ink-muted"
        aria-hidden="true"
      >
        <svg
          className="size-4"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2.5" y="3" width="11" height="10" rx="1.75" />
          <path d="M5.5 6.5h5M5.5 9.5h3" />
        </svg>
      </div>
      <p className="max-w-sm text-sm text-ink-secondary">{text}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
