import Button from "./Button";

export default function ErrorState({ message = "Có lỗi xảy ra", onRetry }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-danger-border bg-danger-soft px-6 py-8 text-center"
      role="alert"
    >
      <div
        className="flex size-8 items-center justify-center rounded-lg border border-danger-border bg-surface text-danger"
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
          <circle cx="8" cy="8" r="6" />
          <path d="M8 5v3.5M8 11h.01" />
        </svg>
      </div>
      <p className="max-w-md text-sm font-medium text-danger">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  );
}
