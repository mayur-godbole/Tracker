import { apiClient } from "./apiClient";

export async function getDashboardSummary(query = {}, options = {}) {
  const res = await apiClient.get("/dashboard/summary", {
    query,
    signal: options.signal,
  });
  return res?.data || null;
}

export async function getDashboardTrends(query = {}, options = {}) {
  const res = await apiClient.get("/dashboard/trends", {
    query,
    signal: options.signal,
  });
  return (
    res?.data || {
      currency: "INR",
      period: { start_date: "", end_date: "", bucket: "monthly" },
      items: [],
    }
  );
}

export async function getCategoryBreakdown(query = {}, options = {}) {
  const res = await apiClient.get("/dashboard/category-breakdown", {
    query,
    signal: options.signal,
  });
  return (
    res?.data || {
      currency: "INR",
      type: query.type || "expense",
      period: { start_date: "", end_date: "" },
      total_minor: 0,
      total: "0.00",
      items: [],
    }
  );
}
