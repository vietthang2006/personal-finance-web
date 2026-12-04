import { Inbox } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function EmptyState({
  text,
  description,
  icon,
  action,
}) {
  const { lang } = useI18n();
  const resolvedText = text ?? (lang === "en" ? "No data yet" : "Chưa có dữ liệu");
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[24px] bg-surface px-6 py-12 text-center">
      <div
        className="flex size-12 items-center justify-center rounded-full bg-brand-100/80 text-brand-700"
        aria-hidden="true"
      >
        {icon || <Inbox className="size-5" strokeWidth={1.75} />}
      </div>
      <div className="max-w-sm space-y-1">
        <p className="text-sm font-medium text-ink-primary">{resolvedText}</p>
        {description && (
          <p className="text-[13px] leading-relaxed text-ink-secondary">
            {description}
          </p>
        )}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
