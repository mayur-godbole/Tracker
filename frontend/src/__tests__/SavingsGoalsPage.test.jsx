import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SavingsGoalsPage from "../pages/SavingsGoalsPage";

function jsonResp(data, status = 200, message = "OK", meta = null) {
  return new Response(
    JSON.stringify({
      success: status < 400,
      message,
      data: status < 400 ? data : null,
      errors: status < 400 ? undefined : [],
      meta,
    }),
    { status, headers: { "Content-Type": "application/json" } }
  );
}

describe("M4-T5 SavingsGoalsPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders savings goals, opens contribution modal, and surfaces 422 withdrawal error", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((url, init) => {
      const target = String(url);
      if (target.includes("/contributions") && init?.method === "POST") {
        return Promise.resolve(
          jsonResp(
            null,
            422,
            "Withdrawal amount cannot exceed saved goal balance."
          )
        );
      }
      return Promise.resolve(
        jsonResp(
          {
            items: [
              {
                id: 3,
                title: "Emergency Fund",
                target_amount: "50000.00",
                saved_amount: "12500.00",
                remaining: "37500.00",
                over_target: "0.00",
                over_target_minor: 0,
                currency: "INR",
                target_date: "2027-06-30",
                description: "6-month cash reserve",
                status: "active",
                progress: 25,
                is_completed: false,
                days_remaining: 203,
              },
            ],
          },
          200,
          "OK",
          {
            pagination: {
              page: 1,
              page_size: 12,
              total_items: 1,
              total_pages: 1,
            },
          }
        )
      );
    });

    render(<SavingsGoalsPage />);

    expect(await screen.findByText("Emergency Fund")).toBeInTheDocument();
    expect(screen.getByText("25.0%")).toBeInTheDocument();
    expect(screen.getByText("203d left")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Contribute" }));
    expect(
      await screen.findByText("Update Progress: Emergency Fund")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Withdraw (-)" }));
    fireEvent.change(screen.getByLabelText(/amount/i), {
      target: { value: "20000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Record Withdrawal" })
    );

    expect(
      await screen.findByText(
        "Withdrawal amount cannot exceed saved goal balance."
      )
    ).toBeInTheDocument();
  });
});
