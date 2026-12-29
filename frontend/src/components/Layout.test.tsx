import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { OverdueReminder } from "./Layout";

describe("sidebar reminder", () => {
  it("shows the overdue count and the oldest date", () => {
    render(
      <MemoryRouter>
        <OverdueReminder count={2} oldest="2026-12-17" />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link")).toHaveAttribute("href", "/");
    expect(screen.getByText("2 follow-ups overdue")).toBeInTheDocument();
    expect(screen.getByText(/Dec 17, 2026/)).toBeInTheDocument();
  });
  it("is hidden when nothing is overdue", () => {
    const { container } = render(
      <MemoryRouter>
        <OverdueReminder count={0} oldest={null} />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
