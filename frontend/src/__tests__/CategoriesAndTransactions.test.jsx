import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CategoriesPage from "../pages/CategoriesPage";
import TransactionsPage from "../pages/TransactionsPage";

describe("CategoriesPage & TransactionsPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders CategoriesPage and displays 409 conflict on referenced category delete", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          message: "Categories retrieved.",
          data: {
            items: [
              {
                id: 10,
                name: "Groceries",
                type: "expense",
                icon: "shopping-basket",
                color: "#E59A3A",
                is_archived: false,
              },
            ],
          },
          meta: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<CategoriesPage />);

    expect(await screen.findByText("Groceries")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete Groceries" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          message: "Cannot delete a category referenced by transactions.",
          errors: [],
          data: null,
        }),
        { status: 409, headers: { "Content-Type": "application/json" } }
      )
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(
      await screen.findByText(
        "Cannot delete a category referenced by transactions."
      )
    ).toBeInTheDocument();
  });

  it("renders TransactionsPage items and shows inline validation on empty form submit", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockImplementation((url) => {
      if (String(url).includes("/categories")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              success: true,
              message: "OK",
              data: {
                items: [
                  {
                    id: 1,
                    name: "Groceries",
                    type: "expense",
                    icon: "shopping-basket",
                    color: "#E59A3A",
                    is_archived: false,
                  },
                ],
              },
              meta: null,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            message: "OK",
            data: {
              items: [
                {
                  id: 99,
                  title: "Weekly groceries",
                  amount: "2450.00",
                  amount_minor: 245000,
                  currency: "INR",
                  type: "expense",
                  category_id: 1,
                  category: {
                    id: 1,
                    name: "Groceries",
                    icon: "shopping-basket",
                    color: "#E59A3A",
                    type: "expense",
                  },
                  date: "2026-12-03",
                  payment_method: "upi",
                  description: "Vegetables",
                },
              ],
            },
            meta: {
              pagination: {
                page: 1,
                page_size: 20,
                total_items: 1,
                total_pages: 1,
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    });

    render(<TransactionsPage />);

    expect(await screen.findAllByText("Weekly groceries")).not.toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Add transaction" }));
    fireEvent.click(screen.getByRole("button", { name: "Save transaction" }));

    expect(await screen.findByText("Title is required.")).toBeInTheDocument();
    expect(
      screen.getByText("Amount must be greater than zero.")
    ).toBeInTheDocument();
  });
});
