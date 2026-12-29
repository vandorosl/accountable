import { describe, expect, it } from "vitest";
import { deleteImpactText } from "./ConfirmDelete";

describe("what deleting says about linked records", () => {
  it("organization", () => {
    expect(deleteImpactText("organization", { contacts: 3, deals: 2 })).toBe("Its 3 contacts and 2 deals will be kept, with no organization.");
    expect(deleteImpactText("organization", { contacts: 1, deals: 1 })).toBe("Its 1 contact and 1 deal will be kept, with no organization.");
    expect(deleteImpactText("organization", { contacts: 0, deals: 0 })).toBe("It has no contacts or deals. This can't be undone.");
  });
  it("contact", () => {
    expect(deleteImpactText("contact", { deals: 2, activities: 5 })).toBe(
      "The 2 deals it's the main contact of will be kept, with no main contact. Its 5 activities will be deleted.",
    );
    expect(deleteImpactText("contact", { deals: 0, activities: 0 })).toBe("It has no activities.");
  });
  it("deal", () => {
    expect(deleteImpactText("deal", { activities: 4 })).toBe("Its 4 activities and its stage history will be deleted.");
    expect(deleteImpactText("deal", { activities: 1 })).toBe("Its 1 activity and its stage history will be deleted.");
  });
  it("while the counts load", () => {
    expect(deleteImpactText("deal", undefined)).toBe("Checking linked records…");
  });
});
