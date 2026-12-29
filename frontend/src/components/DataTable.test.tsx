import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Building2 } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { DataTable, type Column } from "./DataTable";

type Row = { id: number; name: string; city: string; size: number };
const rows: Row[] = [
  { id: 1, name: "Brightwater", city: "Chicago", size: 30 },
  { id: 2, name: "Acme", city: "Denver", size: 120 },
  { id: 3, name: "Corvid", city: "Austin", size: 8 },
];
const columns: Column<Row>[] = [
  { id: "name", header: "Name", text: (r) => r.name, cell: (r) => r.name },
  { id: "city", header: "City", text: (r) => r.city, cell: (r) => r.city },
  { id: "size", header: "Size", sort: (r) => r.size, cell: (r) => String(r.size) },
];

function setup(overrides: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
  const props = {
    rows,
    columns,
    noun: ["company", "companies"] as [string, string],
    onOpen: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onAdd: vi.fn(),
    addLabel: "Add company",
    emptyIcon: Building2,
    emptyText: "No companies yet.",
    ...overrides,
  };
  render(<DataTable {...props} />);
  return props;
}

const names = () => screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);

describe("DataTable", () => {
  it("searches any text column and updates the count", async () => {
    setup();
    await userEvent.type(screen.getByRole("searchbox"), "denv");
    expect(names()).toEqual(["Acme"]);
    expect(screen.getByText("1 of 3 companies")).toBeInTheDocument();
  });

  it("sorts on click, and reverses on a second click", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Size/ }));
    expect(names()).toEqual(["Corvid", "Brightwater", "Acme"]);
    await userEvent.click(screen.getByRole("button", { name: /Size/ }));
    expect(names()).toEqual(["Acme", "Brightwater", "Corvid"]);
    expect(screen.getByRole("columnheader", { name: /Size/ })).toHaveAttribute("aria-sort", "descending");
  });

  it("has labelled Edit and Delete buttons that don't open the row", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: "Edit Acme" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete Corvid" }));
    expect(props.onEdit).toHaveBeenCalledWith(rows[1]);
    expect(props.onDelete).toHaveBeenCalledWith(rows[2]);
    expect(props.onOpen).not.toHaveBeenCalled();
  });

  it("opens a row with Enter", async () => {
    const props = setup();
    const row = screen.getAllByRole("row")[1];
    row.focus();
    await userEvent.keyboard("{Enter}");
    expect(props.onOpen).toHaveBeenCalledWith(rows[0]);
  });

  it("shows an empty state with an Add button", async () => {
    const props = setup({ rows: [] });
    expect(screen.getByText("No companies yet.")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Add company" })[1]);
    expect(props.onAdd).toHaveBeenCalled();
  });

  it("says when a search matches nothing", async () => {
    setup();
    await userEvent.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText('No companies match "zzz".')).toBeInTheDocument();
  });
});
