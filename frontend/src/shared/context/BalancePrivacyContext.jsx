/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "pf_hide_balances";
const BalancePrivacyContext = createContext({
  hidden: false,
  toggleHidden: () => {},
  setHidden: () => {},
});

function readInitial() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

let globalBalanceHidden = readInitial();

export function isBalanceHidden() {
  return globalBalanceHidden;
}

export function BalancePrivacyProvider({ children }) {
  const [hidden, setHiddenState] = useState(() => {
    const initial = readInitial();
    globalBalanceHidden = initial;
    return initial;
  });

  const setHidden = useCallback((val) => {
    setHiddenState((prev) => {
      const next = typeof val === "function" ? val(prev) : Boolean(val);
      globalBalanceHidden = next;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const toggleHidden = useCallback(() => setHidden((v) => !v), [setHidden]);

  // Global keyboard shortcut: Shift+B to toggle balance masking (when not typing in an input)
  useEffect(() => {
    function onKeyDown(e) {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) {
        return;
      }
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleHidden();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleHidden]);

  const value = useMemo(
    () => ({ hidden, toggleHidden, setHidden }),
    [hidden, toggleHidden, setHidden]
  );

  return (
    <BalancePrivacyContext.Provider value={value}>
      {children}
    </BalancePrivacyContext.Provider>
  );
}

export function useBalancePrivacy() {
  return useContext(BalancePrivacyContext);
}
