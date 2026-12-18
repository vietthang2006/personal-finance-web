import { useCallback, useEffect, useMemo, useState } from "react";
import { useBalancePrivacy } from "@/shared/context/BalancePrivacyContext";
import {
  I18nContext,
  LANG_STORAGE_KEY,
  getCurrentLang,
  translate,
} from "./i18nContext";

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(getCurrentLang);
  const { hidden: balanceHidden } = useBalancePrivacy();

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
      document.title = translate(lang, "app.title");
    }
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    setLangState(next === "en" ? "en" : "vi");
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === "en" ? "vi" : "en"));
  }, []);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t, balanceHidden }),
    [lang, setLang, toggleLang, t, balanceHidden]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
