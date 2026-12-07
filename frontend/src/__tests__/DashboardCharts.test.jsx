import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CategoryPieChart,
  IncomeExpenseChart,
  SummaryKpiGrid,
} from "../components/charts";
import {
  getCategoryBreakdown,
  getDashboardSummary,
  getDashboardTrends,
} from "../services/dashboardService";

describe("M3-T2 dashboardService and analytics components", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls dashboard endpoints with query params via dashboardService", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            message: "OK",
            data: { income: "5000.00", items: [] },
            meta: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const summary = await getDashboardSummary({
      start_date: "2026-12-01",
      end_date: "2026-12-31",
    });
    expect(summary.income).toBe("5000.00");
    expect(String(fetchSpy.mock.calls[0][0])).toContain(
      "/api/v1/dashboard/summary?start_date=2026-12-01&end_date=2026-12-31"
    );

    await getDashboardTrends({ period: "monthly", year: 2026 });
    expect(String(fetchSpy.mock.calls[1][0])).toContain(
      "/api/v1/dashboard/trends?period=monthly&year=2026"
    );

    await getCategoryBreakdown({
      start_date: "2026-12-01",
      end_date: "2026-12-31",
      type: "expense",
    });
    expect(String(fetchSpy.mock.calls[2][0])).toContain(
      "/api/v1/dashboard/category-breakdown?start_date=2026-12-01&end_date=2026-12-31&type=expense"
    );
  });

  it("renders SummaryKpiGrid loading, error, N/A savings rate, and populated comparison states", () => {
    const { rerender } = render(<SummaryKpiGrid loading />);
    expect(
      screen.getByRole("status", { name: "Loading financial summary cards" })
    ).toBeInTheDocument();

    const retryFn = vi.fn();
    rerender(<SummaryKpiGrid error="Network timeout" onRetry={retryFn} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Network timeout");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retryFn).toHaveBeenCalledTimes(1);

    rerender(
      <SummaryKpiGrid
        summary={{
          currency: "INR",
          income: "0.00",
          expenses: "1500.00",
          net_savings: "-1500.00",
          net_savings_minor: -150000,
          savings_rate: null,
          transaction_count: 1,
          comparison: {
            income_change_pct: null,
            expenses_change_pct: 25,
          },
        }}
      />
    );
    expect(screen.getByText("N/A")).toBeInTheDocument();
    expect(screen.getByText(/Deficit/)).toBeInTheDocument();
    expect(screen.getByText("+25.0% vs prev period")).toBeInTheDocument();
  });

  it("renders IncomeExpenseChart with Chart/Table toggle and CategoryPieChart with type switch", () => {
    render(
      <>
        <IncomeExpenseChart
          currency="INR"
          bucket="monthly"
          items={[
            {
              label: "2026-12",
              income: "65000.00",
              expenses: "18250.00",
            },
          ]}
        />
        <CategoryPieChart
          currency="INR"
          type="expense"
          total="18250.00"
          onTypeChange={vi.fn()}
          items={[
            {
              category_id: 1,
              name: "Groceries",
              icon: "shopping-basket",
              color: "#E59A3A",
              total: "12000.00",
              percentage: 65.75,
              transaction_count: 2,
            },
          ]}
        />
      </>
    );

    expect(screen.getByText("Income vs Expenses Trend")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.getByRole("table")).toBeInTheDocument();

    expect(screen.getByText("Category Breakdown")).toBeInTheDocument();
    expect(screen.getByText("Groceries")).toBeInTheDocument();
    expect(screen.getByText("65.8%")).toBeInTheDocument();
  });
});
