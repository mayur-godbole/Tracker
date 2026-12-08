import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "../pages/DashboardPage";

function jsonResponse(data, status = 200) {
  return new Response(
    JSON.stringify({
      success: status < 400,
      message: status < 400 ? "OK" : data?.message || "Error",
      data: status < 400 ? data : null,
      errors: status < 400 ? undefined : [],
      meta: null,
    }),
    { status, headers: { "Content-Type": "application/json" } }
  );
}

describe("M3-T3 DashboardPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders populated KPIs, charts, recent transactions, and supports period presets + custom validation", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      const target = String(url);
      if (target.includes("/dashboard/summary")) {
        if (target.includes("/budgets")) {
        return Promise.resolve(jsonResponse({ items: [] }));
      }
      return Promise.resolve(
          jsonResponse({
            currency: "INR",
            period: { start_date: "2026-12-01", end_date: "2026-12-31" },
            income: "65000.00",
            income_minor: 6500000,
            expenses: "18250.00",
            expenses_minor: 1825000,
            net_savings: "46750.00",
            net_savings_minor: 4675000,
            savings_rate: 71.92,
            transaction_count: 2,
            comparison: {
              income_change_pct: 30,
              expenses_change_pct: -10,
            },
            recent_transactions: [
              {
                id: 5,
                title: "Team Lunch",
                amount: "1250.00",
                currency: "INR",
                type: "expense",
                date: "2026-12-05",
                payment_method: "upi",
                category: { name: "Dining", icon: "utensils", color: "#EF4444" },
              },
            ],
          })
        );
      }
      if (target.includes("/dashboard/trends")) {
        if (target.includes("/budgets")) {
        return Promise.resolve(jsonResponse({ items: [] }));
      }
      return Promise.resolve(
          jsonResponse({
            currency: "INR",
            period: { start_date: "2026-12-01", end_date: "2026-12-31", bucket: "daily" },
            items: [
              { label: "2026-12-05", income: "65000.00", expenses: "18250.00" },
            ],
          })
        );
      }
      if (target.includes("/budgets")) {
        return Promise.resolve(jsonResponse({ items: [] }));
      }
      return Promise.resolve(
        jsonResponse({
          currency: "INR",
          type: "expense",
          total: "18250.00",
          items: [
            {
              category_id: 2,
              name: "Dining",
              icon: "utensils",
              color: "#EF4444",
              total: "18250.00",
              percentage: 100,
              transaction_count: 1,
            },
          ],
        })
      );
    });

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByText("Personal Expense Dashboard")
    ).toBeInTheDocument();
    expect(await screen.findByText("71.92%")).toBeInTheDocument();
    expect(await screen.findByText("Team Lunch")).toBeInTheDocument();
    expect(screen.getByText("Monthly Budgets")).toBeInTheDocument();

    const initialCalls = fetchSpy.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Last Month" }));
    await waitFor(() => {
      expect(fetchSpy.mock.calls.length).toBeGreaterThan(initialCalls);
    });

    const beforeCustomCalls = fetchSpy.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    fireEvent.change(screen.getByLabelText("Start date"), {
      target: { value: "2026-12-31" },
    });
    fireEvent.change(screen.getByLabelText("End date"), {
      target: { value: "2026-12-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Range" }));

    expect(
      await screen.findByText("Start date cannot be later than end date.")
    ).toBeInTheDocument();
    expect(fetchSpy.mock.calls.length).toBe(beforeCustomCalls);
  }, 15000);

  it("renders first-time empty state CTA and recovers from API error on retry", async () => {
    let shouldFailSummary = true;
    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      const target = String(url);
      if (target.includes("/dashboard/summary")) {
        if (shouldFailSummary) {
          if (target.includes("/budgets")) {
        return Promise.resolve(jsonResponse({ items: [] }));
      }
      return Promise.resolve(
            jsonResponse({ message: "Database temporarily busy" }, 503)
          );
        }
        if (target.includes("/budgets")) {
        return Promise.resolve(jsonResponse({ items: [] }));
      }
      return Promise.resolve(
          jsonResponse({
            currency: "INR",
            income: "0.00",
            expenses: "0.00",
            net_savings: "0.00",
            net_savings_minor: 0,
            savings_rate: null,
            transaction_count: 0,
            comparison: {},
            recent_transactions: [],
          })
        );
      }
      if (target.includes("/budgets")) {
        return Promise.resolve(jsonResponse({ items: [] }));
      }
      return Promise.resolve(
        jsonResponse({ currency: "INR", period: { bucket: "daily" }, items: [], total: "0.00" })
      );
    });

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByText("Database temporarily busy")
    ).toBeInTheDocument();

    shouldFailSummary = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByText("No transactions recorded yet")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Add your first transaction" })
    ).toHaveAttribute("href", "/transactions");
  });
});
