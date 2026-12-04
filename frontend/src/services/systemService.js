import { apiClient } from "./apiClient";

export async function checkHealth({ signal } = {}) {
  const res = await apiClient.get("/health", {
    skipAuth: true,
    skipAuthRedirect: true,
    signal,
  });
  return res?.data || { status: "ok" };
}
