import { isValidElement } from "react";
import { Inbox } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

function renderEmptyIcon(icon) {
  if (!icon) return <Inbox className="size-5" strokeWidth={1.75} />;
  if (isValidElement(icon)) return icon;
  if (typeof icon === "function" || (typeof icon === "object" && icon.$$typeof)) {
    const IconComp = icon;
    return <IconComp className="size-5" strokeWidth={1.75} />;
  }
  return <Inbox className="size-5" strokeWidth={1.75} />;
}

export default function EmptyState({
  text,
  description,
  icon,
  action,
}) {
  const { lang } = useI18n();
  const resolvedText = text ?? (lang === "en" ? "No data yet" : "Chưa có dữ liệu");
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[16px] border border-dashed border-border bg-surface-2/70 px-6 py-12 text-center">
      <div
        className="flex size-12 items-center justify-center rounded-[14px] border border-brand-border bg-brand-soft text-brand"
        aria-hidden="true"
      >
        {renderEmptyIcon(icon)}
      </div>
      <div className="max-w-sm space-y-1">
        <p className="text-sm font-semibold text-ink-primary">{resolvedText}</p>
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
