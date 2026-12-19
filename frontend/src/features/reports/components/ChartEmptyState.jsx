import { BarChart3 } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function ChartEmptyState({ title, description, action = null }) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  return (
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-border bg-surface-2/60 px-6 py-12 text-center">
      <span
        className="mb-3 flex size-11 items-center justify-center rounded-[12px] border border-brand-border bg-brand-soft text-brand"
        aria-hidden="true"
      >
        <BarChart3 className="size-5" strokeWidth={1.85} />
      </span>
      <p className="text-sm font-semibold text-ink-primary">
        {title || (isEn ? "No data for this period" : "Chưa có dữ liệu trong kỳ này")}
      </p>
      {description && (
        <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
