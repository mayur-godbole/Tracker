import { apiClient } from "./apiClient";
import { notifyNotificationsChanged } from "./notificationService";

export async function listGoals(query = {}, options = {}) {
  const res = await apiClient.get("/savings-goals", {
    query,
    signal: options.signal,
  });
  return {
    items: res?.data?.items || [],
    pagination: res?.meta?.pagination || {
      page: 1,
      page_size: 20,
      total_items: 0,
      total_pages: 0,
    },
  };
}

export async function getGoal(id) {
  const res = await apiClient.get(`/savings-goals/${id}`);
  return res?.data || null;
}

export async function createGoal(payload) {
  const res = await apiClient.post("/savings-goals", payload);
  notifyNotificationsChanged();
  return res?.data?.goal || null;
}

export async function updateGoal(id, payload) {
  const res = await apiClient.patch(`/savings-goals/${id}`, payload);
  notifyNotificationsChanged();
  return res?.data?.goal || null;
}

export async function addGoalContribution(id, payload) {
  const res = await apiClient.post(
    `/savings-goals/${id}/contributions`,
    payload
  );
  notifyNotificationsChanged();
  return res?.data || null;
}

export async function deleteGoal(id) {
  return apiClient.delete(`/savings-goals/${id}`);
}
