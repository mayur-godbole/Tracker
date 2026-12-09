import { apiClient } from "./apiClient";
import { notifyNotificationsChanged } from "./notificationService";

export async function listBudgets(query = {}, options = {}) {
  const res = await apiClient.get("/budgets", {
    query,
    signal: options.signal,
  });
  return res?.data?.items || [];
}

export async function createBudget(payload) {
  const res = await apiClient.post("/budgets", payload);
  notifyNotificationsChanged();
  return res?.data?.budget || null;
}

export async function updateBudget(id, payload) {
  const res = await apiClient.patch(`/budgets/${id}`, payload);
  notifyNotificationsChanged();
  return res?.data?.budget || null;
}

export async function deleteBudget(id) {
  return apiClient.delete(`/budgets/${id}`);
}
