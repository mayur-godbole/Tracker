import { apiClient } from "./apiClient";

export function notifyNotificationsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("tracker:notifications-changed"));
  }
}

export async function listNotifications(query = {}, options = {}) {
  const res = await apiClient.get("/notifications", {
    query,
    signal: options.signal,
  });
  return {
    items: res?.data?.items || [],
    unread_count: Number(res?.data?.unread_count ?? 0),
    pagination: res?.meta?.pagination || {
      page: 1,
      page_size: 20,
      total_items: 0,
      total_pages: 0,
    },
  };
}

export async function markNotificationRead(id) {
  const res = await apiClient.patch(`/notifications/${id}/read`);
  notifyNotificationsChanged();
  return res?.data?.notification || null;
}

export async function markAllNotificationsRead() {
  const res = await apiClient.post("/notifications/read-all");
  notifyNotificationsChanged();
  return res?.data || { updated_count: 0 };
}
