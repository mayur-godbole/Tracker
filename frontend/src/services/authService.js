import { apiClient } from "./apiClient";

export async function registerUser({ full_name, email, password }) {
  const res = await apiClient.post(
    "/auth/register",
    { full_name, email, password },
    { skipAuth: true, skipAuthRedirect: true }
  );
  return res.data;
}

export async function loginUser({ email, password }) {
  const res = await apiClient.post(
    "/auth/login",
    { email, password },
    { skipAuth: true, skipAuthRedirect: true }
  );
  return res.data;
}

export async function logoutUser() {
  return apiClient.post("/auth/logout", {}, { skipAuthRedirect: true });
}

export async function fetchCurrentUser() {
  const res = await apiClient.get("/auth/me");
  return res.data;
}

export async function requestPasswordReset({ email }) {
  const res = await apiClient.post(
    "/auth/forgot-password",
    { email },
    { skipAuth: true, skipAuthRedirect: true }
  );
  return res;
}

export async function confirmPasswordReset({ token, new_password }) {
  const res = await apiClient.post(
    "/auth/reset-password",
    { token, new_password },
    { skipAuth: true, skipAuthRedirect: true }
  );
  return res;
}

export async function changePassword({ current_password, new_password }) {
  const res = await apiClient.post("/auth/change-password", {
    current_password,
    new_password,
  });
  return res;
}
