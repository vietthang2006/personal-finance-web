import { api } from "@/shared/api/client";

export function listBudgets(params = {}) {
  return api.get("/budgets", { params });
}

export const getBudget = (budgetId) => api.get(`/budgets/${budgetId}`);

export const createBudget = (data) => api.post("/budgets", data);

export const updateBudget = (budgetId, data) =>
  api.put(`/budgets/${budgetId}`, data);

export const deleteBudget = (budgetId) => api.del(`/budgets/${budgetId}`);

export const addBudgetCategory = (budgetId, data) =>
  api.post(`/budgets/${budgetId}/categories`, data);

export const updateBudgetCategory = (budgetId, categoryId, data) =>
  api.put(`/budgets/${budgetId}/categories/${categoryId}`, data);

export const deleteBudgetCategory = (budgetId, categoryId) =>
  api.del(`/budgets/${budgetId}/categories/${categoryId}`);

export const getBudgetProgress = (budgetId) =>
  api.get(`/budgets/${budgetId}/progress`);

export const listBudgetAlerts = (budgetId) =>
  api.get(`/budgets/${budgetId}/alerts`);
