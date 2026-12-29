import { render, screen } from "@testing-library/react";
import { Users } from "lucide-react";
import { describe, expect, it } from "vitest";
import { EmptyState } from "./EmptyState";

describe("EmptyState", () => {
  it("shows a line and an action", () => {
    render(<EmptyState icon={Users} text="No contacts yet." action={<button>Add contact</button>} />);
    expect(screen.getByText("No contacts yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add contact" })).toBeInTheDocument();
  });
});
