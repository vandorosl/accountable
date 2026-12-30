import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockFetch, renderWithApp } from "../test/utils";
import { ActivityDialog } from "./activity";
import { ContactDialog, OrganizationDialog } from "./forms";

afterEach(() => vi.unstubAllGlobals());

describe("forms", () => {
  it("shows an error under the field when it's left blank, and on Save", async () => {
    const fetch = mockFetch(() => ({ status: 200, body: [] }));
    renderWithApp(<OrganizationDialog open onOpenChange={() => {}} />);
    const name = screen.getByLabelText("Name");
    await userEvent.click(name);
    await userEvent.tab();
    expect(await screen.findByText("Enter the organization's name.")).toBeInTheDocument();
    expect(name).toHaveAttribute("aria-invalid", "true");
    await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
    expect(fetch).not.toHaveBeenCalledWith("/api/organizations", expect.objectContaining({ method: "POST" }));
  });

  it("puts a server field error next to its field", async () => {
    mockFetch((method, path) => {
      if (method === "POST" && path === "/contacts")
        return { status: 409, body: { detail: "Another contact already uses this email.", fields: { email: "Another contact already uses this email." } } };
      return { status: 200, body: [] };
    });
    const onOpenChange = vi.fn();
    renderWithApp(<ContactDialog open onOpenChange={onOpenChange} />);
    await userEvent.type(screen.getByLabelText("Name"), "Sam");
    await userEvent.type(screen.getByLabelText(/Email/), "sam@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
    expect(await screen.findByText("Another contact already uses this email.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Email/)).toHaveAttribute("aria-invalid", "true");
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("keeps the form and what was typed when Accountable can't be reached", async () => {
    mockFetch((method) => (method === "POST" ? "offline" : { status: 200, body: [] }));
    const onOpenChange = vi.fn();
    renderWithApp(<OrganizationDialog open onOpenChange={onOpenChange} />);
    await userEvent.type(screen.getByLabelText("Name"), "Acme");
    await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
    await waitFor(() =>
      expect(screen.getAllByText("Couldn't save the organization. Check that Accountable is still running, then try again.").length).toBeGreaterThan(0),
    );
    expect(screen.getByLabelText("Name")).toHaveValue("Acme");
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("saves and closes", async () => {
    const fetch = mockFetch((method) => (method === "POST" ? { status: 201, body: { id: 7, name: "Acme" } } : { status: 200, body: [] }));
    const onOpenChange = vi.fn();
    renderWithApp(<OrganizationDialog open onOpenChange={onOpenChange} />);
    await userEvent.type(screen.getByLabelText("Name"), "  Acme ");
    await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const post = fetch.mock.calls.find(([, init]) => init?.method === "POST")!;
    expect(JSON.parse(String(post[1]!.body))).toEqual({ name: "Acme", website: null, industry: null, notes: null });
  });
});

describe("activity form", () => {
  it("says so when the deal it's logged on no longer exists (review I-2)", async () => {
    mockFetch((method, path) => {
      if (method === "POST" && path === "/activities")
        return { status: 422, body: { detail: "Please check the highlighted fields.", fields: { deal_id: "That deal no longer exists." } } };
      if (path === "/deals") return { status: 200, body: [{ id: 3, name: "Gone deal" }] };
      if (path === "/meta") return { status: 200, body: { today: "2026-06-15" } };
      return { status: 200, body: [] };
    });
    const onOpenChange = vi.fn();
    renderWithApp(<ActivityDialog open onOpenChange={onOpenChange} />);
    await screen.findByRole("option", { name: "Gone deal" });
    await userEvent.selectOptions(screen.getByLabelText("On"), "d:3");
    await userEvent.type(screen.getByLabelText("Description"), "Called");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("That deal no longer exists.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText("Couldn't save the activity. That deal no longer exists.").length).toBeGreaterThan(0));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
