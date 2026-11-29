import { AlertTriangle, RotateCcw } from "lucide-react";
import Button from "./Button";

export default function ErrorState({ message = "Có lỗi xảy ra", onRetry }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3.5 rounded-[24px] bg-danger-bg/75 px-6 py-9 text-center"
      role="alert"
    >
      <div
        className="flex size-12 items-center justify-center rounded-full bg-shell text-danger shadow-xs"
        aria-hidden="true"
      >
        <AlertTriangle className="size-5" strokeWidth={1.75} />
      </div>
      <p className="max-w-md text-sm font-medium text-danger">{message}</p>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          className="bg-shell text-ink-primary shadow-xs hover:bg-surface"
          onClick={onRetry}
        >
          <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Thử lại</span>
        </Button>
      )}
    </div>
  );
}
