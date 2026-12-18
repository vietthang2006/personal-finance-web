import { getCurrentLang } from "@/shared/i18n/i18nContext";

// Ngày thuần "2026-10-02": tự tách để không bị lệch ngày do múi giờ
function parseDateOnly(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function toDate(value) {
  if (!value) return null;
  const d =
    typeof value === "string"
      ? parseDateOnly(value) ?? new Date(value)
      : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function getActiveLocale(langOverride) {
  const lang = langOverride ?? getCurrentLang();
  return lang === "en" ? "en-US" : "vi-VN";
}

const dateFormatters = {};
const shortDateFormatters = {};
const dateTimeFormatters = {};
const monthFormatters = {};

/**
 * Định dạng ngày nhất quán theo locale:
 * - vi-VN: "16/12/2026" (dd/mm/yyyy)
 * - en-US: "Dec 16, 2026" (tránh nhầm lẫn mm/dd vs dd/mm)
 */
export function formatDate(value, langOverride) {
  const d = toDate(value);
  if (!d) return "—";
  const locale = getActiveLocale(langOverride);
  if (!dateFormatters[locale]) {
    dateFormatters[locale] = new Intl.DateTimeFormat(
      locale,
      locale === "en-US"
        ? { month: "short", day: "numeric", year: "numeric" }
        : { day: "2-digit", month: "2-digit", year: "numeric" }
    );
  }
  return dateFormatters[locale].format(d);
}

/**
 * Định dạng ngày rút gọn cho trục biểu đồ:
 * - vi-VN: "16/12"
 * - en-US: "Dec 16"
 */
export function formatShortDate(value, langOverride) {
  const d = toDate(value);
  if (!d) return "";
  const locale = getActiveLocale(langOverride);
  if (!shortDateFormatters[locale]) {
    shortDateFormatters[locale] = new Intl.DateTimeFormat(
      locale,
      locale === "en-US"
        ? { month: "short", day: "numeric" }
        : { day: "2-digit", month: "2-digit" }
    );
  }
  return shortDateFormatters[locale].format(d);
}

/**
 * Định dạng ngày giờ nhất quán theo locale:
 * - vi-VN: "00:02 17/12/2026" (24h + dd/mm/yyyy)
 * - en-US: "Dec 17, 2026, 12:02 AM"
 */
export function formatDateTime(value, langOverride) {
  const d = toDate(value);
  if (!d) return "—";
  const locale = getActiveLocale(langOverride);
  if (locale === "vi-VN") {
    if (!dateTimeFormatters["vi-time"]) {
      dateTimeFormatters["vi-time"] = new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
    }
    return `${dateTimeFormatters["vi-time"].format(d)} ${formatDate(d, "vi")}`;
  }
  if (!dateTimeFormatters[locale]) {
    dateTimeFormatters[locale] = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  }
  return dateTimeFormatters[locale].format(d);
}

/**
 * Định dạng nhãn tháng "YYYY-MM":
 * - vi-VN: "Tháng 12/2026"
 * - en-US: "Dec 2026"
 */
export function formatMonthLabel(monthStr, langOverride) {
  const m = /^(\d{4})-(\d{2})$/.exec(monthStr || "");
  if (!m) return monthStr || "";
  const locale = getActiveLocale(langOverride);
  if (locale === "vi-VN") {
    return `Tháng ${m[2]}/${m[1]}`;
  }
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  if (!monthFormatters[locale]) {
    monthFormatters[locale] = new Intl.DateTimeFormat(locale, {
      month: "short",
      year: "numeric",
    });
  }
  return monthFormatters[locale].format(d);
}

// Đưa ngày về dạng "2026-10-02" để gửi lên backend
export function toISODate(date) {
  const d = toDate(date);
  if (!d) return null;
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
