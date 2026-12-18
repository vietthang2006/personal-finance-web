import { Clock } from "lucide-react";

export default function RateLimitBanner({ message }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 flex items-start gap-2.5 rounded-none border border-warning-border border-l-4 border-l-warning bg-warning-bg px-4 py-3 text-[13px] font-medium text-warning tabular-nums"
    >
      <Clock className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
