import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./api";

export const loanKeys = {
  all: ["loans"],
  summary: () => ["loans", "summary"],
  list: (filters) => ["loans", "list", filters],
  detail: (id) => ["loans", "detail", id],
  schedule: (id) => ["loans", "schedule", id],
  statements: (filters) => ["loans", "statements", filters],
};

function invalidateFinancialCaches(qc) {
  qc.invalidateQueries({ queryKey: loanKeys.all });
  qc.invalidateQueries({ queryKey: ["accounts"] });
  qc.invalidateQueries({ queryKey: ["transactions"] });
  qc.invalidateQueries({ queryKey: ["dashboard"] });
  qc.invalidateQueries({ queryKey: ["budgets"] });
}

export function useLoanSummary() {
  return useQuery({
    queryKey: loanKeys.summary(),
    queryFn: api.getLoanSummary,
  });
}

export function useLoans(filters = {}) {
  return useQuery({
    queryKey: loanKeys.list(filters),
    queryFn: () => api.listLoans(filters),
  });
}

export function useLoanDetail(loanId, enabled = true) {
  return useQuery({
    queryKey: loanKeys.detail(loanId),
    queryFn: () => api.getLoanDetail(loanId),
    enabled: Boolean(loanId) && enabled,
  });
}

export function useLoanSchedule(loanId, enabled = true) {
  return useQuery({
    queryKey: loanKeys.schedule(loanId),
    queryFn: () => api.getLoanSchedule(loanId),
    enabled: Boolean(loanId) && enabled,
    retry: false,
  });
}

export function useCreateLoan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createLoan,
    onSuccess: () => invalidateFinancialCaches(qc),
  });
}

export function useUpdateLoan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => api.updateLoan(id, data),
    onSuccess: () => invalidateFinancialCaches(qc),
  });
}

export function useDeleteLoan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteLoan,
    onSuccess: () => invalidateFinancialCaches(qc),
  });
}

export function useRecordLoanPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => api.recordLoanPayment(id, data),
    onSuccess: () => invalidateFinancialCaches(qc),
  });
}

export function useMarkLoanDefaulted() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.markLoanDefaulted,
    onSuccess: () => invalidateFinancialCaches(qc),
  });
}

export function useCreditCardStatements(filters = {}) {
  return useQuery({
    queryKey: loanKeys.statements(filters),
    queryFn: () => api.listCreditCardStatements(filters),
  });
}

export function useCreateCreditCardStatement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createCreditCardStatement,
    onSuccess: () => invalidateFinancialCaches(qc),
  });
}

export function usePayCreditCardStatement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => api.payCreditCardStatement(id, data),
    onSuccess: () => invalidateFinancialCaches(qc),
  });
}
