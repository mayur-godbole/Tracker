import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import NotificationBell from "../components/layout/NotificationBell";
import BudgetsPage from "../pages/BudgetsPage";

function jsonResp(data, status = 200, message = "OK") {
  return new Response(
    JSON.stringify({
      success: status < 400,
      message,
      data: status < 400 ? data : null,
      errors: status < 400 ? undefined : [],
      meta: null,
    }),
    { status, headers: { "Content-Type": "application/json" } }
  );
}

describe("M4-T3 BudgetsPage & NotificationBell", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders over-budget state on BudgetsPage and handles 409 duplicate budget error", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((url, init) => {
      const target = String(url);
      if (target.includes("/categories")) {
        return Promise.resolve(
          jsonResp({
            items: [
              {
                id: 5,
                name: "Dining",
                type: "expense",
                icon: "utensils",
                color: "#F97316",
                is_archived: false,
              },
            ],
          })
        );
      }
      if (target.includes("/budgets") && init?.method === "POST") {
        return Promise.resolve(
          jsonResp(
            null,
            409,
            "An active budget for this month and scope already exists."
          )
        );
      }
      return Promise.resolve(
        jsonResp({
          items: [
            {
              id: 1,
              name: "Overall Cap",
              amount: "10000.00",
              amount_minor: 1000000,
              spent: "11500.00",
              spent_minor: 1150000,
              remaining: "-1500.00",
              remaining_minor: -150000,
              currency: "INR",
              month: "2026-12",
              category_id: null,
              category: null,
              alert_thresholds: [80, 100],
              utilisation: 115,
              is_over_budget: true,
              status: "over_budget",
              is_archived: false,
            },
          ],
        })
      );
    });

    render(<BudgetsPage />);

    expect(await screen.findByText("Overall Cap")).toBeInTheDocument();
    expect(screen.getByText("Over Budget")).toBeInTheDocument();
    expect(screen.getByText("115.0%")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add Budget" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/budget name/i), {
      target: { value: "Duplicate Cap" },
    });
    fireEvent.change(screen.getByLabelText(/limit amount/i), {
      target: { value: "5000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Budget" }));

    expect(
      await screen.findByText(
        "An active budget for this month and scope already exists."
      )
    ).toBeInTheDocument();
  });

  it("renders NotificationBell unread count, opens drawer, and marks notifications read", async () => {
    const readIds = new Set();
    vi.spyOn(globalThis, "fetch").mockImplementation((url, init) => {
      const target = String(url);
      if (target.includes("/notifications/read-all") && init?.method === "POST") {
        readIds.add(10);
        readIds.add(11);
        return Promise.resolve(jsonResp({ updated_count: 1 }));
      }
      if (target.includes("/notifications/10/read") && init?.method === "PATCH") {
        readIds.add(10);
        return Promise.resolve(
          jsonResp({
            notification: { id: 10, title: "Groceries at 80%", is_read: true },
          })
        );
      }
      const items = [
        {
          id: 10,
          title: "Groceries at 80%",
          message: "80% reached",
          is_read: readIds.has(10),
          created_at: "2026-12-08T06:00:00Z",
        },
        {
          id: 11,
          title: "Budget exceeded: Dining",
          message: "110% reached",
          is_read: readIds.has(11),
          created_at: "2026-12-08T06:05:00Z",
        },
      ];
      return Promise.resolve(
        jsonResp({
          unread_count: items.filter((i) => !i.is_read).length,
          items,
        })
      );
    });

    render(<NotificationBell isAuthenticated />);

    const bell = await screen.findByRole("button", {
      name: "Notifications (2 unread)",
    });
    fireEvent.click(bell);

    expect(await screen.findByText("Groceries at 80%")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: 'Mark "Groceries at 80%" as read' })
    );
    expect(
      await screen.findByRole("button", { name: "Notifications (1 unread)" })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    expect(
      await screen.findByRole("button", { name: "Notifications" })
    ).toBeInTheDocument();
  });
});
