import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./api";

export const adminKeys = {
  all: ["admin"],
  overview: ["admin", "overview"],
  users: ["admin", "users"],
  userList: (params) => ["admin", "users", "list", params],
  userDetail: (id) => ["admin", "users", "detail", id],
  categories: (params) => ["admin", "categories", params],
  categoriesAll: ["admin", "categories"],
  auditLogs: (params) => ["admin", "audit-logs", params],
  auditLogsAll: ["admin", "audit-logs"],
};

// 1. Overview
export function useAdminOverview() {
  return useQuery({
    queryKey: adminKeys.overview,
    queryFn: api.getAdminOverview,
    retry: (count, error) => error?.status !== 403 && error?.status !== 401 && count < 1,
  });
}

// 2. Users
export function useAdminUsers(params = {}) {
  return useQuery({
    queryKey: adminKeys.userList(params),
    queryFn: () => api.listAdminUsers(params),
    placeholderData: (prev) => prev,
    retry: (count, error) => error?.status !== 403 && error?.status !== 401 && count < 1,
  });
}

export function useAdminUserDetail(userId, enabled = true) {
  return useQuery({
    queryKey: adminKeys.userDetail(userId),
    queryFn: () => api.getAdminUserDetail(userId),
    enabled: Boolean(userId) && enabled,
    retry: (count, error) => error?.status !== 403 && error?.status !== 401 && count < 1,
  });
}

export function useUpdateAdminUserStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, status, reason }) =>
      api.updateAdminUserStatus(userId, { status, reason }),
    onSuccess: (_res, { userId }) => {
      qc.invalidateQueries({ queryKey: adminKeys.users });
      qc.invalidateQueries({ queryKey: adminKeys.userDetail(userId) });
      qc.invalidateQueries({ queryKey: adminKeys.overview });
      qc.invalidateQueries({ queryKey: adminKeys.auditLogsAll });
    },
  });
}

export function useUpdateAdminUserRoles() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, roles }) => api.updateAdminUserRoles(userId, roles),
    onSuccess: (_res, { userId }) => {
      qc.invalidateQueries({ queryKey: adminKeys.users });
      qc.invalidateQueries({ queryKey: adminKeys.userDetail(userId) });
      qc.invalidateQueries({ queryKey: adminKeys.overview });
      qc.invalidateQueries({ queryKey: adminKeys.auditLogsAll });
    },
  });
}

export function useRevokeAdminUserSessions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId) => api.revokeAdminUserSessions(userId),
    onSuccess: (_res, userId) => {
      qc.invalidateQueries({ queryKey: adminKeys.userDetail(userId) });
      qc.invalidateQueries({ queryKey: adminKeys.auditLogsAll });
    },
  });
}

// 3. System Categories
export function useAdminCategories({ kind, includeInactive = true } = {}) {
  return useQuery({
    queryKey: adminKeys.categories({ kind: kind || null, includeInactive }),
    queryFn: () => api.listAdminCategories({ kind, includeInactive }),
    retry: (count, error) => error?.status !== 403 && error?.status !== 401 && count < 1,
  });
}

export function useCreateAdminCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createAdminCategory,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.categoriesAll });
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: adminKeys.auditLogsAll });
    },
  });
}

export function useUpdateAdminCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ categoryId, data }) =>
      api.updateAdminCategory(categoryId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.categoriesAll });
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: adminKeys.auditLogsAll });
    },
  });
}

export function useCreateAdminSubcategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ categoryId, data }) =>
      api.createAdminSubcategory(categoryId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.categoriesAll });
      qc.invalidateQueries({ queryKey: ["subcategories"] });
      qc.invalidateQueries({ queryKey: adminKeys.auditLogsAll });
    },
  });
}

export function useUpdateAdminSubcategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ categoryId, subcategoryId, data }) =>
      api.updateAdminSubcategory(categoryId, subcategoryId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.categoriesAll });
      qc.invalidateQueries({ queryKey: ["subcategories"] });
      qc.invalidateQueries({ queryKey: adminKeys.auditLogsAll });
    },
  });
}

// 4. Audit Logs
export function useAdminAuditLogs(params = {}) {
  return useQuery({
    queryKey: adminKeys.auditLogs(params),
    queryFn: () => api.listAdminAuditLogs(params),
    placeholderData: (prev) => prev,
    retry: (count, error) => error?.status !== 403 && error?.status !== 401 && count < 1,
  });
}
