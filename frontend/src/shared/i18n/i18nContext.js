import { createContext, useContext } from "react";
import { translations } from "./translations";

export const LANG_STORAGE_KEY = "pf_lang";

export function getCurrentLang() {
  if (typeof document !== "undefined") {
    const docLang = document.documentElement.lang;
    if (docLang === "en" || docLang === "vi") return docLang;
  }
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "en" || saved === "vi") return saved;
    } catch {
      // Ignore storage errors
    }
  }
  return "vi";
}

function resolveKey(dict, key) {
  if (!dict || !key) return undefined;
  if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
  const parts = key.split(".");
  let cur = dict;
  for (const part of parts) {
    if (
      cur &&
      typeof cur === "object" &&
      Object.prototype.hasOwnProperty.call(cur, part)
    ) {
      cur = cur[part];
    } else {
      return undefined;
    }
  }
  return typeof cur === "string" ? cur : undefined;
}

export function translate(lang, key, vars) {
  const active = translations[lang] ?? translations.vi;
  let template =
    resolveKey(active, key) ?? resolveKey(translations.vi, key) ?? key;
  if (vars && typeof template === "string") {
    for (const [k, v] of Object.entries(vars)) {
      template = template.replaceAll(`{{${k}}}`, String(v ?? ""));
    }
  }
  return template;
}

export const I18nContext = createContext({
  lang: "vi",
  setLang: () => {},
  toggleLang: () => {},
  t: (key, vars) => translate("vi", key, vars),
});

export function useI18n() {
  return useContext(I18nContext);
}
