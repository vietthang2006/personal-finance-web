import { api } from "@/shared/api/client";

export function listGoals(params = {}) {
  return api.get("/goals", { params });
}

export const getGoal = (goalId) => api.get(`/goals/${goalId}`);

export const createGoal = (data) => api.post("/goals", data);

export const updateGoal = (goalId, data) =>
  api.patch(`/goals/${goalId}`, data);

export const cancelGoal = (goalId) =>
  api.patch(`/goals/${goalId}`, { status: "cancelled" });

export const contributeToGoal = (goalId, data) =>
  api.post(`/goals/${goalId}/contributions`, data);
