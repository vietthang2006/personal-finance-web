import { api } from "@/shared/api/client";

export function listBudgets(params = {}) {
  return api.get("/budgets", { params });
}

export const getBudget = (budgetId) => api.get(`/budgets/${budgetId}`);

export const createBudget = (data) => api.post("/budgets", data);

export const updateBudget = (budgetId, data) =>
  api.put(`/budgets/${budgetId}`, data);

export const deleteBudget = (budgetId) => api.del(`/budgets/${budgetId}`);

export const addBudgetCategory = async (budgetId, data) => {
  const current = await getBudget(budgetId);
  const existing = (current?.categories ?? []).map((c) => ({
    category_id: Number(c.category_id),
    limit_amount: String(c.limit_amount).trim(),
    warn_percent: Math.round(Number(c.warn_percent ?? 80)),
  }));
  const targetCatId = Number(data.category_id);
  const filtered = existing.filter((c) => c.category_id !== targetCatId);
  return updateBudget(budgetId, {
    categories: [
      ...filtered,
      {
        category_id: targetCatId,
        limit_amount: String(data.limit_amount).trim(),
        warn_percent: Math.round(Number(data.warn_percent ?? 80)),
      },
    ],
  });
};

export const updateBudgetCategory = async (budgetId, categoryId, data) => {
  const current = await getBudget(budgetId);
  const updated = (current?.categories ?? []).map((c) =>
    Number(c.category_id) === Number(categoryId)
      ? {
          category_id: Number(c.category_id),
          limit_amount: String(data.limit_amount ?? c.limit_amount).trim(),
          warn_percent: Math.round(Number(data.warn_percent ?? c.warn_percent ?? 80)),
        }
      : {
          category_id: Number(c.category_id),
          limit_amount: String(c.limit_amount).trim(),
          warn_percent: Math.round(Number(c.warn_percent ?? 80)),
        }
  );
  return updateBudget(budgetId, { categories: updated });
};

export const deleteBudgetCategory = async (budgetId, categoryId) => {
  const current = await getBudget(budgetId);
  const remaining = (current?.categories ?? [])
    .filter((c) => Number(c.category_id) !== Number(categoryId))
    .map((c) => ({
      category_id: c.category_id,
      limit_amount: c.limit_amount,
      warn_percent: c.warn_percent,
    }));
  return updateBudget(budgetId, { categories: remaining });
};

export const getBudgetProgress = (budgetId) =>
  getBudget(budgetId).then((b) => b?.progress ?? null);

export const listBudgetAlerts = (budgetId) =>
  getBudget(budgetId).then((b) => b?.alerts ?? []);
