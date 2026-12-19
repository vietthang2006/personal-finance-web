import { getCurrentLang } from "@/shared/i18n/i18nContext";

const pluralRulesCache = {};

function getPluralRule(locale) {
  if (!pluralRulesCache[locale]) {
    pluralRulesCache[locale] = new Intl.PluralRules(locale);
  }
  return pluralRulesCache[locale];
}

/**
 * Định dạng số nhiều chuẩn ICU theo locale (Intl.PluralRules).
 * Ví dụ: formatPlural(1, { enOne: "goal", enOther: "goals", vi: "mục tiêu" }) -> "1 goal" / "1 mục tiêu"
 */
export function formatPlural(count, { enOne, enOther, vi }, langOverride) {
  const n = Number(count) || 0;
  const lang = langOverride ?? getCurrentLang();
  if (lang !== "en") {
    return `${n} ${vi}`;
  }
  const category = getPluralRule("en-US").select(n);
  const noun = category === "one" ? enOne : enOther;
  return `${n} ${noun}`;
}
