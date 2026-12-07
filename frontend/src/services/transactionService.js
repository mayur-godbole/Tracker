import { apiClient } from "./apiClient";

export async function listTransactions(query = {}) {
  const res = await apiClient.get("/transactions", { query });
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

export async function createTransaction(payload) {
  const res = await apiClient.post("/transactions", payload);
  return res?.data;
}

export async function updateTransaction(id, payload) {
  const res = await apiClient.patch(`/transactions/${id}`, payload);
  return res?.data;
}

export async function deleteTransaction(id) {
  return apiClient.delete(`/transactions/${id}`);
}

export async function listIncome(query = {}) {
  const res = await apiClient.get("/income", { query });
  return {
    items: res?.data?.items || [],
    summary: res?.data?.summary || null,
    pagination: res?.meta?.pagination || {
      page: 1,
      page_size: 20,
      total_items: 0,
      total_pages: 0,
    },
  };
}

export async function createIncome(payload) {
  const res = await apiClient.post("/income", payload);
  return res?.data;
}

export async function listExpenses(query = {}) {
  const res = await apiClient.get("/expenses", { query });
  return {
    items: res?.data?.items || [],
    summary: res?.data?.summary || null,
    pagination: res?.meta?.pagination || {
      page: 1,
      page_size: 20,
      total_items: 0,
      total_pages: 0,
    },
  };
}

export async function createExpense(payload) {
  const res = await apiClient.post("/expenses", payload);
  return res?.data;
}
