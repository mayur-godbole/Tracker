import { apiClient } from "./apiClient";

export async function listCategories({ type, includeArchived = false } = {}) {
  const res = await apiClient.get("/categories", {
    query: {
      type: type || undefined,
      include_archived: includeArchived ? "true" : "false",
    },
  });
  return res?.data?.items || [];
}

export async function createCategory(payload) {
  const res = await apiClient.post("/categories", payload);
  return res?.data?.category;
}

export async function updateCategory(id, payload) {
  const res = await apiClient.patch(`/categories/${id}`, payload);
  return res?.data?.category;
}

export async function deleteCategory(id) {
  return apiClient.delete(`/categories/${id}`);
}
