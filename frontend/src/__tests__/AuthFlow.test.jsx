import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProtectedRoute from "../components/auth/ProtectedRoute";
import PublicOnlyRoute from "../components/auth/PublicOnlyRoute";
import { AuthProvider } from "../context/AuthContext";
import LoginPage from "../pages/auth/LoginPage";
import RegisterPage from "../pages/auth/RegisterPage";

function renderWithAuth(initialPath = "/dashboard") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Protected Dashboard</div>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Milestone 2 Auth Flow & ProtectedRoute", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("redirects unauthenticated user from /dashboard to /login and signs in", async () => {
    renderWithAuth("/dashboard");

    expect(
      await screen.findByRole("heading", { name: "Sign in" })
    ).toBeInTheDocument();

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          message: "Login successful.",
          data: {
            access_token: "jwt-abc",
            token_type: "Bearer",
            expires_in: 3600,
            user: {
              id: 1,
              full_name: "Aarav Patel",
              email: "aarav@example.com",
            },
          },
          meta: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    // Second fetch triggered by AuthContext /auth/me hydration after token set
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          message: "OK",
          data: {
            user: {
              id: 1,
              full_name: "Aarav Patel",
              email: "aarav@example.com",
            },
          },
          meta: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: "aarav@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: "ExampleStrongPass!29" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Protected Dashboard")).toBeInTheDocument();
  });

  it("validates confirm password mismatch on RegisterPage", async () => {
    renderWithAuth("/register");

    expect(
      await screen.findByRole("heading", { name: "Create account" })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: "Aarav Patel" },
    });
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: "aarav@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: "ExampleStrongPass!29" },
    });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: "DifferentPass!29" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Passwords do not match.")).toBeInTheDocument();
  });
});
