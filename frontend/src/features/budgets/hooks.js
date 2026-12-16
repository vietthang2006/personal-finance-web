import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./api";

export const budgetKeys = {
  all: ["budgets"],
  list: (filters) => ["budgets", "list", filters],
  detail: (id) => ["budgets", "detail", id],
  progress: (id) => ["budgets", "progress", id],
  alerts: (id) => ["budgets", "alerts", id],
};

export function useBudgets(filters = {}) {
  return useQuery({
    queryKey: budgetKeys.list(filters),
    queryFn: () => api.listBudgets(filters),
  });
}

export function useBudget(budgetId, enabled = true) {
  return useQuery({
    queryKey: budgetKeys.detail(budgetId),
    queryFn: () => api.getBudget(budgetId),
    enabled: Boolean(budgetId) && enabled,
  });
}

export function useBudgetProgress(budgetId, enabled = true) {
  return useQuery({
    queryKey: budgetKeys.progress(budgetId),
    queryFn: () => api.getBudgetProgress(budgetId),
    enabled: Boolean(budgetId) && enabled,
  });
}

export function useBudgetAlerts(budgetId, enabled = true) {
  return useQuery({
    queryKey: budgetKeys.alerts(budgetId),
    queryFn: () => api.listBudgetAlerts(budgetId),
    enabled: Boolean(budgetId) && enabled,
  });
}

export function useCreateBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createBudget,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: budgetKeys.all });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useUpdateBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ budgetId, data }) => api.updateBudget(budgetId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: budgetKeys.all });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useDeleteBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteBudget,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: budgetKeys.all });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useAddBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ budgetId, data }) => api.addBudgetCategory(budgetId, data),
    onSuccess: (_res, { budgetId }) => {
      qc.invalidateQueries({ queryKey: budgetKeys.detail(budgetId) });
      qc.invalidateQueries({ queryKey: budgetKeys.progress(budgetId) });
      qc.invalidateQueries({ queryKey: budgetKeys.alerts(budgetId) });
      qc.invalidateQueries({ queryKey: ["budgets", "list"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useUpdateBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ budgetId, categoryId, data }) =>
      api.updateBudgetCategory(budgetId, categoryId, data),
    onSuccess: (_res, { budgetId }) => {
      qc.invalidateQueries({ queryKey: budgetKeys.detail(budgetId) });
      qc.invalidateQueries({ queryKey: budgetKeys.progress(budgetId) });
      qc.invalidateQueries({ queryKey: budgetKeys.alerts(budgetId) });
      qc.invalidateQueries({ queryKey: ["budgets", "list"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useDeleteBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ budgetId, categoryId }) =>
      api.deleteBudgetCategory(budgetId, categoryId),
    onSuccess: (_res, { budgetId }) => {
      qc.invalidateQueries({ queryKey: budgetKeys.detail(budgetId) });
      qc.invalidateQueries({ queryKey: budgetKeys.progress(budgetId) });
      qc.invalidateQueries({ queryKey: budgetKeys.alerts(budgetId) });
      qc.invalidateQueries({ queryKey: ["budgets", "list"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}
