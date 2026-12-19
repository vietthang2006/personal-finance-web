import { api } from "@/shared/api/client";

// 1. Overview
export function getAdminOverview() {
  return api.get("/admin/overview");
}

// 2. Users & Sessions
export function listAdminUsers({ q, status, role, offset = 0, limit = 20 } = {}) {
  return api.get("/admin/users", {
    params: { q, status, role, offset, limit },
  });
}

export function getAdminUserDetail(userId) {
  return api.get(`/admin/users/${userId}`);
}

export function updateAdminUserStatus(userId, { status, reason }) {
  const payload = { status };
  if (reason && reason.trim()) {
    payload.reason = reason.trim();
  }
  return api.patch(`/admin/users/${userId}/status`, payload);
}

export function updateAdminUserRoles(userId, roles) {
  // Always ensure "user" role is included per backend contract
  const normalized = Array.from(new Set(["user", ...roles]));
  return api.put(`/admin/users/${userId}/roles`, { roles: normalized });
}

export function revokeAdminUserSessions(userId) {
  return api.post(`/admin/users/${userId}/revoke-sessions`);
}

// 3. System Categories & Subcategories (user_id IS NULL)
export function listAdminCategories({ kind, includeInactive = true } = {}) {
  return api.get("/admin/categories", {
    params: {
      kind: kind || undefined,
      include_inactive: includeInactive,
    },
  });
}

export function createAdminCategory(data) {
  return api.post("/admin/categories", data);
}

export function updateAdminCategory(categoryId, data) {
  return api.patch(`/admin/categories/${categoryId}`, data);
}

export function createAdminSubcategory(categoryId, data) {
  return api.post(`/admin/categories/${categoryId}/subcategories`, data);
}

export function updateAdminSubcategory(categoryId, subcategoryId, data) {
  return api.patch(
    `/admin/categories/${categoryId}/subcategories/${subcategoryId}`,
    data
  );
}

// 4. Audit Logs
export function listAdminAuditLogs({
  action,
  entityType,
  actorId,
  q,
  fromDt,
  toDt,
  offset = 0,
  limit = 50,
} = {}) {
  return api.get("/admin/audit-logs", {
    params: {
      action: action || undefined,
      entity_type: entityType || undefined,
      actor_id: actorId || undefined,
      q: q || undefined,
      from_dt: fromDt || undefined,
      to_dt: toDt || undefined,
      offset,
      limit,
    },
  });
}
