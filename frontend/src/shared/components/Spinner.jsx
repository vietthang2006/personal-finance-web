import { useI18n } from "@/shared/i18n/i18nContext";

export default function Spinner({ label }) {
  const { lang } = useI18n();
  const resolvedLabel = label ?? (lang === "en" ? "Loading…" : "Đang tải…");
  return (
    <div
      className="flex items-center justify-center gap-3 py-12 text-sm text-ink-secondary"
      role="status"
      aria-live="polite"
    >
      <span
        className="size-5 animate-spin rounded-full border-2 border-brand-100 border-t-brand-600"
        aria-hidden="true"
      />
      <span>{resolvedLabel}</span>
    </div>
  );
}
