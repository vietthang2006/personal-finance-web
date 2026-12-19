import { useCallback, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api/client";

const PAGE_LIMIT = 100;
const MAX_PAGES = 10; // Safety cap: 1,000 rows max per report query
const SAVED_VIEWS_KEY = "pf_saved_report_views_v1";

export const reportKeys = {
  transactions: (params) => ["reports", "transactions", params],
  fx: (base, target) => ["reports", "fx", base, target],
  subcategories: (catId) => ["subcategories", catId, true],
};

async function fetchBoundedTransactions(params) {
  const allItems = [];
  let isTruncated = false;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const batch = await api.get("/transactions", {
      params: {
        account_id: params.account_id || undefined,
        kind: params.kind || undefined,
        category_id: params.category_id ? Number(params.category_id) : undefined,
        from_date: params.from_date || undefined,
        to_date: params.to_date || undefined,
        offset: page * PAGE_LIMIT,
        limit: PAGE_LIMIT,
      },
    });

    const list = Array.isArray(batch) ? batch : [];
    allItems.push(...list);

    if (list.length < PAGE_LIMIT) {
      break;
    }
    if (page === MAX_PAGES - 1) {
      isTruncated = true;
    }
  }

  return {
    items: allItems,
    isTruncated,
    loadedCount: allItems.length,
  };
}

/**
 * Loads transactions in the selected report range via existing GET /transactions
 * with safe bounded pagination (max 1,000 rows) and transparent truncation flag.
 */
export function useReportTransactions(params, enabled = true) {
  const normalized = useMemo(
    () => ({
      from_date: params.from_date || "",
      to_date: params.to_date || "",
      account_id: params.account_id || "",
      kind: params.kind || "",
      category_id: params.category_id || "",
    }),
    [
      params.from_date,
      params.to_date,
      params.account_id,
      params.kind,
      params.category_id,
    ]
  );

  return useQuery({
    queryKey: reportKeys.transactions(normalized),
    queryFn: () => fetchBoundedTransactions(normalized),
    enabled: Boolean(enabled && normalized.from_date && normalized.to_date),
    staleTime: 60 * 1000,
  });
}

/**
 * Fetches latest VCB exchange rates for any foreign currencies present in user accounts.
 */
export function useReportFxRates(baseCurrency, foreignCurrencies = []) {
  const uniqueForeign = useMemo(
    () =>
      Array.from(
        new Set(
          foreignCurrencies.filter((c) => Boolean(c) && c !== baseCurrency)
        )
      ).sort(),
    [baseCurrency, foreignCurrencies]
  );

  const queries = useQueries({
    queries: uniqueForeign.map((code) => ({
      queryKey: reportKeys.fx(code, baseCurrency),
      queryFn: () =>
        api.get("/exchange-rates/latest", {
          params: {
            base_currency: code,
            target_currency: baseCurrency,
            rate_type: "transfer_buy",
            source: "VCB",
          },
        }),
      retry: false,
      staleTime: 5 * 60 * 1000,
    })),
  });

  const rateMap = useMemo(() => {
    const map = {};
    uniqueForeign.forEach((code, idx) => {
      const rate = queries[idx]?.data?.rate;
      if (rate !== null && rate !== undefined) {
        map[code] = rate;
      }
    });
    return map;
  }, [uniqueForeign, queries]);

  const isLoading = queries.some((q) => q.isLoading);
  return { rateMap, isLoading };
}

/**
 * Extracts subcategories from the embedded `categories[].subcategories` returned by
 * `GET /api/v1/categories` (zero N+1 requests after backend API consolidation).
 */
export function useReportSubcategories(categories = []) {
  const subcategoryMap = useMemo(() => {
    const map = {};
    (Array.isArray(categories) ? categories : []).forEach((cat) => {
      const subs = Array.isArray(cat?.subcategories) ? cat.subcategories : [];
      subs.forEach((sub) => {
        if (sub && sub.id !== undefined && sub.id !== null) {
          map[sub.id] = sub;
        }
      });
    });
    return map;
  }, [categories]);

  return { subcategoryMap };
}

function readSavedViews() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_VIEWS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Stores UI-only report view configurations (tab, preset/dates, granularity, filters, chartMode)
 * in localStorage. Never stores financial transactions or balances.
 */
export function useSavedReportViews() {
  const [views, setViews] = useState(readSavedViews);

  const saveView = useCallback((name, config) => {
    const trimmed = String(name ?? "").trim();
    if (!trimmed) return;
    setViews((prev) => {
      const next = [
        {
          id: `${Date.now()}`,
          name: trimmed.slice(0, 60),
          config,
        },
        ...prev,
      ].slice(0, 12);
      try {
        window.localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const deleteView = useCallback((id) => {
    setViews((prev) => {
      const next = prev.filter((v) => v.id !== id);
      try {
        window.localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  return { views, saveView, deleteView };
}
