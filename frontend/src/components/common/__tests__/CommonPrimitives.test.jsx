import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  Loader,
  Modal,
} from "../index";

describe("Common UI primitives", () => {
  it("renders Button loading state and disables clicks", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>
    );
    const btn = screen.getByRole("button", { name: /please wait/i });
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("associates Input label and renders inline validation error", () => {
    render(
      <Input
        label="Amount"
        required
        error="Amount must be greater than zero."
      />
    );
    const input = screen.getByLabelText(/amount/i);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Amount must be greater than zero."
    );
  });

  it("renders Modal dialog and closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen title="Delete Transaction" onClose={onClose}>
        <p>Are you sure?</p>
      </Modal>
    );
    expect(
      screen.getByRole("dialog", { name: "Delete Transaction" })
    ).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders Loader, EmptyState, and ErrorState with retry", () => {
    const onRetry = vi.fn();
    render(
      <>
        <Loader label="Fetching records..." />
        <EmptyState title="Nothing here" description="Add a record." />
        <ErrorState message="Network timeout" onRetry={onRetry} />
      </>
    );
    expect(screen.getByRole("status")).toHaveTextContent("Fetching records...");
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
