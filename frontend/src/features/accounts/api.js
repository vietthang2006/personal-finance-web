import { api } from "@/shared/api/client";

export async function listAccounts({ includeArchived = false } = {}) {
  const data = await api.get("/accounts", {
    params: { include_archived: includeArchived ? true : undefined },
  });

  if (Array.isArray(data)) {
    return {
      default_currency: "VND",
      total_assets_base: "0",
      total_liabilities_base: "0",
      net_worth_base: "0",
      accounts: data,
      warnings: [],
    };
  }
  return data;
}

export const getAccount = (accountId) => api.get(`/accounts/${accountId}`);

export const createAccount = (data) => api.post("/accounts", data);

export const updateAccount = (accountId, data) =>
  api.patch(`/accounts/${accountId}`, data);

export const deleteAccount = (accountId) => api.del(`/accounts/${accountId}`);

export const archiveAccount = (accountId) =>
  api.patch(`/accounts/${accountId}`, { is_archived: true });

export const unarchiveAccount = (accountId) =>
  api.patch(`/accounts/${accountId}`, { is_archived: false });

export function getAccountHistory(accountId, { startDate, endDate } = {}) {
  return api.get(`/accounts/${accountId}/history`, {
    params: {
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    },
  });
}

// Snapshot endpoint was consolidated into backend automatic history tracking
export const snapshotAccount = (accountId) => api.get(`/accounts/${accountId}`);

// ==================== Exchange Rates ====================

export function getLatestExchangeRate({
  baseCurrency,
  targetCurrency = "VND",
  rateType = "transfer_buy",
  source = "VCB",
}) {
  return api.get("/exchange-rates/latest", {
    params: {
      base_currency: baseCurrency,
      target_currency: targetCurrency,
      rate_type: rateType,
      source,
    },
  });
}

export const syncExchangeRates = () => api.post("/exchange-rates/sync");
