import { api } from "@/shared/api/client";

export function listMarketCatalog({ assetClass } = {}) {
  return api.get("/investments/market/catalog", {
    params: { asset_class: assetClass || undefined },
  });
}

export function getMarketHistory(symbol, months = 24) {
  return api.get(`/investments/market/${encodeURIComponent(symbol)}/history`, {
    params: { months },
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

export function getPortfolioHistory(months = 12) {
  return api.get("/investments/history", {
    params: { months },
  });
}

export function getHoldingHistory(holdingId, months = 12) {
  return api.get(`/investments/holdings/${holdingId}/history`, {
    params: { months },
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
