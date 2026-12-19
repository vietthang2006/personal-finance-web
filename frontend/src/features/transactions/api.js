import { api, downloadBlob, request } from "@/shared/api/client";

// ==================== Transactions ====================

export function listTransactions(params = {}) {
  return api.get("/transactions", { params });
}

export const getTransaction = (id) => api.get(`/transactions/${id}`);

export const createTransaction = (data) => api.post("/transactions", data);

export const updateTransaction = (id, data) => api.patch(`/transactions/${id}`, data);

export const deleteTransaction = (id) => api.del(`/transactions/${id}`);

// ==================== Transaction Tags ====================

export const listTransactionTags = (transactionId) =>
  getTransaction(transactionId).then((tx) => tx?.tags ?? []);

export const assignTransactionTags = async (transactionId, tagIds) => {
  const tx = await getTransaction(transactionId);
  const existingIds = (tx?.tags ?? []).map((t) => t.id);
  const merged = Array.from(new Set([...existingIds, ...tagIds]));
  return updateTransaction(transactionId, { tag_ids: merged });
};

export const removeTransactionTag = async (transactionId, tagId) => {
  const tx = await getTransaction(transactionId);
  const remaining = (tx?.tags ?? [])
    .map((t) => t.id)
    .filter((id) => Number(id) !== Number(tagId));
  return updateTransaction(transactionId, { tag_ids: remaining });
};

// ==================== Transaction Attachments ====================

export const listAttachments = (transactionId) =>
  getTransaction(transactionId).then((tx) => tx?.attachments ?? []);

export function uploadAttachment(transactionId, file) {
  const formData = new FormData();
  formData.append("file", file);
  return request(`/transactions/${transactionId}/attachments`, {
    method: "POST",
    body: formData,
  });
}

export const deleteAttachment = (transactionId, attachmentId) =>
  api.del(`/transactions/${transactionId}/attachments/${attachmentId}`);

export function downloadAttachment(transactionId, attachmentId, fileName) {
  return downloadBlob(
    `/transactions/${transactionId}/attachments/${attachmentId}/download`,
    fileName || "attachment"
  );
}

// ==================== Categories & Subcategories ====================

export function listCategories({ kind, includeInactive = false } = {}) {
  return api.get("/categories", {
    params: {
      kind: kind || undefined,
      include_inactive: includeInactive ? true : undefined,
    },
  });
}

export const createCategory = (data) => api.post("/categories", data);

export const updateCategory = (categoryId, data) =>
  api.patch(`/categories/${categoryId}`, data);

export async function listSubcategories(categoryId, { includeInactive = false } = {}) {
  const categories = await listCategories({ includeInactive });
  const match = (Array.isArray(categories) ? categories : []).find(
    (c) => Number(c.id) === Number(categoryId)
  );
  return Array.isArray(match?.subcategories) ? match.subcategories : [];
}

export const createSubcategory = (categoryId, data) =>
  api.post(`/categories/${categoryId}/subcategories`, data);

export const updateSubcategory = (categoryId, subcategoryId, data) =>
  api.patch(`/categories/${categoryId}/subcategories/${subcategoryId}`, data);

// ==================== Tags ====================

export const listTags = () => api.get("/tags");

export const createTag = (data) => api.post("/tags", data);

export const updateTag = (tagId, data) => api.patch(`/tags/${tagId}`, data);

export const deleteTag = (tagId) => api.del(`/tags/${tagId}`);

// ==================== Transfers ====================

export function listTransfers(params = {}) {
  return api.get("/transfers", { params });
}

export const getTransfer = (transferId) => api.get(`/transfers/${transferId}`);

export const createTransfer = (data) => api.post("/transfers", data);
