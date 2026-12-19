import { AlertCircle } from "lucide-react";

export default function FormError({ message }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-2.5 rounded-none border border-danger-border border-l-4 border-l-danger bg-danger-bg px-4 py-3 text-[13px] font-medium text-danger"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
