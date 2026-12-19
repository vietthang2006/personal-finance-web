import { useCallback, useState } from "react";

const STORAGE_KEY = "pf_dashboard_prefs_v2";
const SCHEMA_VERSION = 2;

export const DEFAULT_WIDGETS = [
  { id: "insights", vi: "Điểm đáng chú ý (Insights)", en: "Financial Insights", visible: true },
  { id: "analytics", vi: "Biểu đồ Dòng tiền & Cơ cấu chi tiêu", en: "Cashflow & Spending Analytics", visible: true },
  { id: "planning", vi: "Kế hoạch: Ngân sách & Mục tiêu", en: "Planning: Budgets & Goals", visible: true },
  { id: "activity", vi: "Hoạt động: Giao dịch & Số dư ví", en: "Activity: Transactions & Accounts", visible: true },
  { id: "heatmap", vi: "Nhịp độ chi tiêu theo ngày", en: "Daily Spending Heatmap", visible: true },
  { id: "upcoming", vi: "Thẻ tín dụng & Hạn thanh toán", en: "Upcoming Credit Card Bills", visible: true },
];

const DEFAULT_PREFS = {
  version: SCHEMA_VERSION,
  density: "comfortable", // "comfortable" | "compact"
  widgets: DEFAULT_WIDGETS,
};

function readPrefs() {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);

    // Safe schema version check: fallback cleanly on version mismatch or corrupt shape
    if (
      !parsed ||
      typeof parsed !== "object" ||
      parsed.version !== SCHEMA_VERSION ||
      !Array.isArray(parsed.widgets)
    ) {
      return DEFAULT_PREFS;
    }

    const density = parsed.density === "compact" ? "compact" : "comfortable";
    const byId = new Map(DEFAULT_WIDGETS.map((w) => [w.id, w]));
    const merged = [];
    const seen = new Set();

    for (const item of parsed.widgets) {
      const def = byId.get(item?.id);
      if (def && !seen.has(def.id)) {
        seen.add(def.id);
        merged.push({ ...def, visible: item.visible !== false });
      }
    }
    for (const def of DEFAULT_WIDGETS) {
      if (!seen.has(def.id)) merged.push(def);
    }

    return { version: SCHEMA_VERSION, density, widgets: merged };
  } catch {
    return DEFAULT_PREFS;
  }
}

function persistPrefs(next) {
  try {
    const payload = {
      version: SCHEMA_VERSION,
      density: next.density,
      widgets: next.widgets.map(({ id, visible }) => ({ id, visible })),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

/**
 * Persists UI-only dashboard preferences (version, density, widget visibility & order)
 * in localStorage. Never stores financial amounts, transactions, or server state.
 */
export function useDashboardLayout() {
  const [prefs, setPrefs] = useState(readPrefs);

  const setDensity = useCallback((nextDensity) => {
    const safe = nextDensity === "compact" ? "compact" : "comfortable";
    setPrefs((prev) => {
      const next = { ...prev, density: safe };
      persistPrefs(next);
      return next;
    });
  }, []);

  const toggleWidget = useCallback((id) => {
    setPrefs((prev) => {
      const next = {
        ...prev,
        widgets: prev.widgets.map((w) =>
          w.id === id ? { ...w, visible: !w.visible } : w
        ),
      };
      persistPrefs(next);
      return next;
    });
  }, []);

  const moveWidget = useCallback((id, direction) => {
    setPrefs((prev) => {
      const idx = prev.widgets.findIndex((w) => w.id === id);
      if (idx === -1) return prev;
      const target = direction === "up" ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.widgets.length) return prev;
      const list = [...prev.widgets];
      const [moved] = list.splice(idx, 1);
      list.splice(target, 0, moved);
      const next = { ...prev, widgets: list };
      persistPrefs(next);
      return next;
    });
  }, []);

  const reorderWidget = useCallback((fromIndex, toIndex) => {
    if (fromIndex === toIndex) return;
    setPrefs((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.widgets.length ||
        toIndex >= prev.widgets.length
      ) {
        return prev;
      }
      const list = [...prev.widgets];
      const [moved] = list.splice(fromIndex, 1);
      list.splice(toIndex, 0, moved);
      const next = { ...prev, widgets: list };
      persistPrefs(next);
      return next;
    });
  }, []);

  const applyOrder = useCallback((orderedIds) => {
    setPrefs((prev) => {
      const byId = new Map(prev.widgets.map((w) => [w.id, w]));
      const list = [];
      const seen = new Set();
      for (const id of orderedIds) {
        const found = byId.get(id);
        if (found && !seen.has(id)) {
          seen.add(id);
          list.push({ ...found, visible: true });
        }
      }
      for (const w of prev.widgets) {
        if (!seen.has(w.id)) list.push(w);
      }
      const next = { ...prev, widgets: list };
      persistPrefs(next);
      return next;
    });
  }, []);

  const resetLayout = useCallback(() => {
    setPrefs(DEFAULT_PREFS);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  return {
    widgets: prefs.widgets,
    density: prefs.density,
    setDensity,
    toggleWidget,
    moveWidget,
    reorderWidget,
    applyOrder,
    resetLayout,
  };
}
