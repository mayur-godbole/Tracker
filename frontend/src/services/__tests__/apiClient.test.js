import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  apiClient,
  setTokenProvider,
  setUnauthorizedHandler,
} from "../apiClient";

describe("apiClient", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setTokenProvider(() => null);
    setUnauthorizedHandler(null);
  });

  it("attaches Bearer token and query parameters on GET", async () => {
    setTokenProvider(() => "jwt-token-123");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "OK",
          data: { items: [] },
          meta: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await apiClient.get("/transactions", {
      query: { page: 1, search: "" },
    });

    expect(res.data.items).toEqual([]);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("/api/v1/transactions?page=1");
    expect(init.headers.Authorization).toBe("Bearer jwt-token-123");
  });

  it("returns null on 204 No Content", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 204 })
    );
    const res = await apiClient.delete("/transactions/10");
    expect(res).toBeNull();
  });

  it("throws ApiError with field errors on 422", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          message: "Validation failed.",
          errors: [
            { field: "amount", code: "must_be_positive", message: "> 0" },
          ],
          data: null,
        }),
        { status: 422, headers: { "Content-Type": "application/json" } }
      )
    );

    await expect(
      apiClient.post("/transactions", { amount: "-5" })
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 422,
      message: "Validation failed.",
      errors: [{ field: "amount", code: "must_be_positive", message: "> 0" }],
    });
  });

  it("calls unauthorizedHandler on 401 except for /auth/login", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ success: false, message: "Expired", errors: [] }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      )
    );
    await expect(apiClient.get("/transactions")).rejects.toBeInstanceOf(
      ApiError
    );
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          message: "Invalid credentials",
          errors: [],
        }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      )
    );
    await expect(
      apiClient.post("/auth/login", { email: "a@b.com", password: "wrong" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
