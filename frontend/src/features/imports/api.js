import { api, request } from "@/shared/api/client";

export function previewImport({ accountId, file }) {
  const formData = new FormData();
  formData.append("account_id", accountId);
  formData.append("file", file);
  return request("/imports/preview", {
    method: "POST",
    body: formData,
  });
}

export function listImportBatches(params = {}) {
  return api.get("/imports/batches", { params });
}

export const getImportBatch = (batchId) =>
  api.get(`/imports/batches/${batchId}`);

export const confirmImportBatch = (batchId, categoryChoices = []) =>
  api.post(`/imports/batches/${batchId}/confirm`, {
    category_choices: categoryChoices,
  });

export const cancelImportBatch = (batchId) =>
  api.del(`/imports/batches/${batchId}`);
