import { AlertTriangle, RotateCcw } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import Button from "./Button";

export default function ErrorState({ message, onRetry }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const resolvedMessage = message ?? (isEn ? "An error occurred" : "Có lỗi xảy ra");

  return (
    <div
      className="flex flex-col items-center justify-center gap-3.5 rounded-[16px] border border-danger-border bg-danger-bg/65 px-6 py-9 text-center"
      role="alert"
    >
      <div
        className="flex size-12 items-center justify-center rounded-[12px] border border-danger-border bg-shell text-danger shadow-2xs"
        aria-hidden="true"
      >
        <AlertTriangle className="size-5" strokeWidth={1.75} />
      </div>
      <p className="max-w-md text-sm font-medium text-danger">{resolvedMessage}</p>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          className="bg-shell text-ink-primary shadow-xs hover:bg-surface"
          onClick={onRetry}
        >
          <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{isEn ? "Retry" : "Thử lại"}</span>
        </Button>
      )}
    </div>
  );
}
