import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate, formatDateTime, formatShortDate } from "@/shared/lib/formatDate";

export default function DateText({
  value,
  variant = "date", // "date" | "short" | "datetime"
  className = "",
}) {
  const { lang } = useI18n();
  if (!value) return <span className={className}>—</span>;

  const text =
    variant === "datetime"
      ? formatDateTime(value, lang)
      : variant === "short"
        ? formatShortDate(value, lang)
        : formatDate(value, lang);

  return (
    <time
      dateTime={typeof value === "string" ? value : undefined}
      className={["tabular-nums", className].filter(Boolean).join(" ")}
    >
      {text}
    </time>
  );
}
