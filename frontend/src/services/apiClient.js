const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "/api/v1"
).replace(/\/+$/, "");

let tokenProvider = () => null;
let unauthorizedHandler = null;

export class ApiError extends Error {
  constructor(message, status = 500, errors = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = Array.isArray(errors) ? errors : [];
  }
}

export function setTokenProvider(providerFn) {
  tokenProvider = typeof providerFn === "function" ? providerFn : () => null;
}

export function setUnauthorizedHandler(handlerFn) {
  unauthorizedHandler = typeof handlerFn === "function" ? handlerFn : null;
}

function buildUrl(path, query) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalizedPath}`, window.location.origin);
  if (query && typeof query === "object") {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return API_BASE_URL.startsWith("http")
    ? url.toString()
    : `${url.pathname}${url.search}`;
}

export async function apiRequest(
  path,
  {
    method = "GET",
    body,
    query,
    headers = {},
    skipAuth = false,
    skipAuthRedirect = false,
    signal,
  } = {}
) {
  const requestHeaders = { ...headers };
  if (body !== undefined && !(body instanceof FormData)) {
    requestHeaders["Content-Type"] = "application/json";
  }

  if (!skipAuth) {
    const token = tokenProvider();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: requestHeaders,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new ApiError(
      "Unable to reach the server. Please check your connection.",
      0,
      []
    );
  }

  if (response.status === 204) {
    return null;
  }

  let payload = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok || payload?.success === false) {
    if (
      response.status === 401 &&
      !skipAuthRedirect &&
      !path.startsWith("/auth/login") &&
      !path.startsWith("/auth/register")
    ) {
      unauthorizedHandler?.();
    }
    throw new ApiError(
      payload?.message || `Request failed with status ${response.status}.`,
      response.status,
      payload?.errors || []
    );
  }

  return payload;
}

export const apiClient = {
  get: (path, options) => apiRequest(path, { ...options, method: "GET" }),
  post: (path, body, options) =>
    apiRequest(path, { ...options, method: "POST", body }),
  patch: (path, body, options) =>
    apiRequest(path, { ...options, method: "PATCH", body }),
  delete: (path, options) => apiRequest(path, { ...options, method: "DELETE" }),
};
