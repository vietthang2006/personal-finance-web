export default function FormError({ message }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-2 rounded-lg border border-danger-border bg-danger-soft px-3 py-2.5 text-xs font-medium text-danger"
    >
      <svg
        className="mt-0.5 size-3.5 shrink-0"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="8" cy="8" r="6" />
        <path d="M8 5v3.25M8 10.75h.01" />
      </svg>
      <span>{message}</span>
    </div>
  );
}
