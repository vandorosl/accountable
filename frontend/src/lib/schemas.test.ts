import { describe, expect, it } from "vitest";
import { activitySchema, contactSchema, dealSchema, newDealSchema, organizationSchema } from "./schemas";

const firstError = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }, field: string) =>
  result.error?.issues.find((i) => i.path[0] === field)?.message;

const deal = { name: "Deal", organization_id: "1", main_contact_id: "", stage: "new" as const, value: "1000", probability: "5", close_date: "" };

describe("form rules match the backend", () => {
  it("refuses blank names", () => {
    expect(firstError(organizationSchema.safeParse({ name: "   " }), "name")).toBe("Enter the organization's name.");
    expect(firstError(contactSchema.safeParse({ name: "", email: "", organization_id: "", status: "lead" }), "name")).toBe("Enter the contact's name.");
    expect(firstError(dealSchema.safeParse({ ...deal, name: " " }), "name")).toBe("Enter the deal's name.");
  });
  it("checks the email shape, and allows none", () => {
    const base = { name: "Sam", organization_id: "", status: "lead" as const };
    expect(firstError(contactSchema.safeParse({ ...base, email: "nope" }), "email")).toBe("Enter an email address like name@company.com.");
    expect(contactSchema.safeParse({ ...base, email: "" }).success).toBe(true);
    expect(contactSchema.safeParse({ ...base, email: "sam@example.com" }).success).toBe(true);
  });
  it("refuses a negative value", () => {
    expect(firstError(dealSchema.safeParse({ ...deal, value: "-5" }), "value")).toBe("The value can't be negative.");
    expect(dealSchema.safeParse({ ...deal, value: "$48,200.50" }).success).toBe(true);
  });
  it("allows commas only between groups of three digits (review N-18)", () => {
    for (const ok of ["48,200", "1,234,567.89", "48200", "999"]) expect(dealSchema.safeParse({ ...deal, value: ok }).success, ok).toBe(true);
    for (const bad of ["1,2,3", "48,20", ",200", "1,,000"]) expect(dealSchema.safeParse({ ...deal, value: bad }).success, bad).toBe(false);
  });
  it("keeps probability between 0 and 100", () => {
    expect(firstError(dealSchema.safeParse({ ...deal, probability: "101" }), "probability")).toBe("Enter a probability from 0% to 100%.");
    expect(firstError(dealSchema.safeParse({ ...deal, probability: "-1" }), "probability")).toBe("Enter a probability from 0% to 100%.");
    expect(dealSchema.safeParse({ ...deal, probability: "0" }).success).toBe(true);
    expect(dealSchema.safeParse({ ...deal, probability: "100" }).success).toBe(true);
  });
  it("needs an organization for a new deal", () => {
    expect(firstError(newDealSchema.safeParse({ ...deal, organization_id: "" }), "organization_id")).toBe("Choose an organization.");
  });
  it("needs a description for an activity", () => {
    expect(firstError(activitySchema.safeParse({ type: "note", description: " ", occurred_at: "2026-01-01T10:00", follow_up_date: "" }), "description")).toBe(
      "Describe what happened.",
    );
  });
});
