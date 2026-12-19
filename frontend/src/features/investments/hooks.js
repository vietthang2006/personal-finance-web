import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./api";

export const investmentKeys = {
  all: ["investments"],
  catalog: (assetClass) => ["investments", "catalog", assetClass || "all"],
  history: (symbol, opts) => ["investments", "history", symbol, opts],
  portfolioHistory: (opts) => ["investments", "portfolioHistory", opts],
  holdingHistory: (id, opts) => ["investments", "holdingHistory", id, opts],
  summary: () => ["investments", "summary"],
  holdings: (filters) => ["investments", "holdings", filters],
  detail: (id) => ["investments", "detail", id],
};

function invalidatePortfolioCaches(qc) {
  qc.invalidateQueries({ queryKey: investmentKeys.all });
  qc.invalidateQueries({ queryKey: ["accounts"] });
  qc.invalidateQueries({ queryKey: ["transactions"] });
  qc.invalidateQueries({ queryKey: ["dashboard"] });
}

export function useMarketCatalog(assetClass) {
  return useQuery({
    queryKey: investmentKeys.catalog(assetClass),
    queryFn: () => api.listMarketCatalog({ assetClass }),
    staleTime: 5 * 60 * 1000,
  });
}

export function useMarketHistory(symbol, enabled = true, opts = { months: 24 }) {
  const normalized = typeof opts === "number" ? { months: opts } : opts;
  return useQuery({
    queryKey: investmentKeys.history(symbol, normalized),
    queryFn: () => api.getMarketHistory(symbol, normalized),
    enabled: Boolean(symbol) && enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePortfolioHistory(opts = { months: 12 }) {
  const normalized = typeof opts === "number" ? { months: opts } : opts;
  return useQuery({
    queryKey: investmentKeys.portfolioHistory(normalized),
    queryFn: () => api.getPortfolioHistory(normalized),
    staleTime: 2 * 60 * 1000,
  });
}

export function useHoldingHistory(holdingId, opts = { months: 12 }, enabled = true) {
  const normalized = typeof opts === "number" ? { months: opts } : opts;
  return useQuery({
    queryKey: investmentKeys.holdingHistory(holdingId, normalized),
    queryFn: () => api.getHoldingHistory(holdingId, normalized),
    enabled: Boolean(holdingId) && enabled,
    staleTime: 2 * 60 * 1000,
  });
}

export function useSyncMarketPrices() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.syncMarketPrices,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: investmentKeys.all });
    },
  });
}

export function usePortfolioSummary() {
  return useQuery({
    queryKey: investmentKeys.summary(),
    queryFn: api.getPortfolioSummary,
  });
}

export function useHoldings(filters = {}) {
  return useQuery({
    queryKey: investmentKeys.holdings(filters),
    queryFn: () => api.listHoldings(filters),
  });
}

export function useHoldingDetail(holdingId, enabled = true) {
  return useQuery({
    queryKey: investmentKeys.detail(holdingId),
    queryFn: () => api.getHoldingDetail(holdingId),
    enabled: Boolean(holdingId) && enabled,
  });
}

export function useCreateHolding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createHolding,
    onSuccess: () => invalidatePortfolioCaches(qc),
  });
}

export function useUpdateHolding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => api.updateHolding(id, data),
    onSuccess: () => invalidatePortfolioCaches(qc),
  });
}

export function useDeleteHolding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteHolding,
    onSuccess: () => invalidatePortfolioCaches(qc),
  });
}

export function useRecordHoldingTrade() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => api.recordHoldingTrade(id, data),
    onSuccess: () => invalidatePortfolioCaches(qc),
  });
}

export function useRunSimulation() {
  return useMutation({
    mutationFn: api.runInvestmentSimulation,
  });
}
