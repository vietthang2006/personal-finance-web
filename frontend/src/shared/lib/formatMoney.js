import { isBalanceHidden } from "@/shared/context/BalancePrivacyContext";
import { getCurrentLang } from "@/shared/i18n/i18nContext";

const NBSP = "\u00A0";
const MASKED_MONEY = "******";
const currencyFormatters = {};
const compactFormatters = {};
const decimalFormatters = {};

function resolveLocale(langOverride) {
  const lang = langOverride ?? getCurrentLang();
  return lang === "en" ? "en-US" : "vi-VN";
}

function getCurrencyFormatter(locale, currency) {
  const key = `${locale}:${currency}`;
  if (!currencyFormatters[key]) {
    currencyFormatters[key] = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "VND" || currency === "JPY" ? 0 : 2,
    });
  }
  return currencyFormatters[key];
}

function getVndNumberFormatter(locale) {
  const key = `vnd-num:${locale}`;
  if (!decimalFormatters[key]) {
    decimalFormatters[key] = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
    });
  }
  return decimalFormatters[key];
}

/**
 * Chỉ dùng để HIỂN THỊ. Backend trả số tiền dạng chuỗi decimal ("85000.00").
 * Không dùng kết quả hoặc Number() để cộng trừ tiền.
 * Quy chuẩn:
 * - Đồng bộ dấu phân cách theo locale đang chọn (vi-VN: 1.000 ₫ | en-US: 1,000 ₫)
 * - Dùng ký hiệu ₫ kèm khoảng trắng không ngắt (\u00A0) cho VND.
 */
export function formatMoney(value, currency = "VND", langOverride) {
  if (value === null || value === undefined || value === "") return "—";

  const n = Number(value);
  if (Number.isNaN(n)) return "—";

  const code = String(currency || "VND").toUpperCase();

  if (isBalanceHidden()) {
    return code === "VND"
      ? `${MASKED_MONEY}${NBSP}₫`
      : `${MASKED_MONEY}${NBSP}${code}`;
  }

  const locale = resolveLocale(langOverride);

  if (code === "VND") {
    return `${getVndNumberFormatter(locale).format(n)}${NBSP}₫`;
  }

  try {
    return getCurrencyFormatter(locale, code).format(n).replace(/đ/g, "₫");
  } catch {
    return `${formatNumber(n, { lang: langOverride })}${NBSP}${code}`;
  }
}

/**
 * Định dạng số rút gọn chuẩn Intl (notation: "compact") theo locale.
 * Ví dụ: 27000000 -> "27 Tr" (vi-VN) / "27M" (en-US).
 */
export function formatCompactNumber(value, langOverride) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  if (isBalanceHidden()) return "***";
  if (n === 0) return "0";

  const locale = resolveLocale(langOverride);
  if (!compactFormatters[locale]) {
    compactFormatters[locale] = new Intl.NumberFormat(locale, {
      notation: "compact",
      compactDisplay: "short",
      maximumFractionDigits: 1,
    });
  }
  return compactFormatters[locale].format(n);
}

/**
 * Định dạng số thông thường theo locale đang chọn.
 */
export function formatNumber(value, { maximumFractionDigits = 2, lang } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  const locale = resolveLocale(lang);
  const key = `${locale}:${maximumFractionDigits}`;
  if (!decimalFormatters[key]) {
    decimalFormatters[key] = new Intl.NumberFormat(locale, {
      maximumFractionDigits,
    });
  }
  return decimalFormatters[key].format(n);
}

/**
 * Định dạng phần trăm theo locale đang chọn.
 */
export function formatPercent(value, digits = 1, langOverride) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0%";
  const locale = resolveLocale(langOverride);
  const key = `pct:${locale}:${digits}`;
  if (!decimalFormatters[key]) {
    decimalFormatters[key] = new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }
  return `${decimalFormatters[key].format(n)}%`;
}
