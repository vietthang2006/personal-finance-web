import { formatCompactNumber, formatMoney } from "../../../shared/lib/formatMoney.js";

/**
 * Format decimal string or number for Sankey node / tooltip display.
 */
export function formatCashFlowMoney(value, currency = "VND", lang = "vi", compact = false) {
  if (compact) {
    const num = formatCompactNumber(value, lang);
    return currency === "VND" ? `${num} ₫` : `${num} ${currency}`;
  }
  return formatMoney(value, currency, lang);
}

/**
 * Format percentage consistently (e.g. "33.9%" or "<0.1%").
 */
export function formatSharePercent(pct) {
  if (typeof pct !== "number" || !Number.isFinite(pct) || pct <= 0) return "0%";
  if (pct < 0.1) return "<0.1%";
  return `${pct.toFixed(1).replace(/\.0$/, "")}%`;
}
