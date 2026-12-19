import { api } from "@/shared/api/client";

export function listMarketCatalog({ assetClass } = {}) {
  return api.get("/investments/market/catalog", {
    params: { asset_class: assetClass || undefined },
  });
}

export function getMarketHistory(symbol, { days, months } = {}) {
  return api.get(`/investments/market/${encodeURIComponent(symbol)}/history`, {
    params: {
      days: days || undefined,
      months: days ? undefined : months || 24,
    },
  });
}

export function syncMarketPrices({ force = false } = {}) {
  return api.post("/investments/market/sync", null, {
    params: { force: force ? true : undefined },
  });
}

export function updateMarketCatalogAdmin(symbol, data) {
  return api.patch(`/investments/market/catalog/${encodeURIComponent(symbol)}`, data);
}

export function getPortfolioSummary() {
  return api.get("/investments/summary");
}

export function getPortfolioHistory({ days, months } = {}) {
  return api.get("/investments/history", {
    params: {
      days: days || undefined,
      months: days ? undefined : months || 12,
    },
  });
}

export function getHoldingHistory(holdingId, { days, months, sincePurchase } = {}) {
  return api.get(`/investments/holdings/${holdingId}/history`, {
    params: {
      days: days || undefined,
      months: days ? undefined : months || 12,
      since_purchase: sincePurchase ? true : undefined,
    },
  });
}

export function listHoldings({ status, assetType } = {}) {
  return api.get("/investments/holdings", {
    params: {
      status: status || undefined,
      asset_type: assetType || undefined,
    },
  });
}

export function getHoldingDetail(holdingId) {
  return api.get(`/investments/holdings/${holdingId}`);
}

export function createHolding(data) {
  return api.post("/investments/holdings", data);
}

export function updateHolding(holdingId, data) {
  return api.patch(`/investments/holdings/${holdingId}`, data);
}

export function deleteHolding(holdingId) {
  return api.del(`/investments/holdings/${holdingId}`);
}

export function recordHoldingTrade(holdingId, data) {
  return api.post(`/investments/holdings/${holdingId}/trades`, data);
}

export function runInvestmentSimulation(payload) {
  return api.post("/investments/simulate", payload);
}
