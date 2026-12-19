import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./api";

export const importKeys = {
  all: ["imports"],
  batches: (filters) => ["imports", "batches", filters],
  detail: (batchId) => ["imports", "detail", batchId],
};

export function useImportBatches(filters = {}) {
  return useQuery({
    queryKey: importKeys.batches(filters),
    queryFn: () => api.listImportBatches(filters),
  });
}

export function useImportBatch(batchId, enabled = true) {
  return useQuery({
    queryKey: importKeys.detail(batchId),
    queryFn: () => api.getImportBatch(batchId),
    enabled: Boolean(batchId) && enabled,
  });
}

export function usePreviewImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.previewImport,
    onSuccess: (preview) => {
      qc.setQueryData(importKeys.detail(preview.id), preview);
      qc.invalidateQueries({ queryKey: ["imports", "batches"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useConfirmImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ batchId, categoryChoices }) =>
      api.confirmImportBatch(batchId, categoryChoices),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: importKeys.all });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["accounts"] });
      qc.invalidateQueries({ queryKey: ["budgets"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useCancelImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.cancelImportBatch,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: importKeys.all });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
