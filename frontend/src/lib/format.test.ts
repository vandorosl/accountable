import { describe, expect, it } from "vitest";
import { addDays, compactMoney, date, dateTime, dollarsToCents, initials, money, percent, plural, shortDate } from "./format";

describe("money", () => {
  it("shows whole dollars with the currency sign", () => {
    expect(money(4_820_000)).toBe("$48,200");
    expect(money(0)).toBe("$0");
    expect(money(123_456_789_00)).toBe("$123,456,789");
  });
  it("is compact on chart axes", () => {
    expect(compactMoney(120_000_000)).toBe("$1.2M");
    expect(compactMoney(4_800_000)).toBe("$48K");
    expect(compactMoney(90_000)).toBe("$900");
    expect(compactMoney(100_000_000)).toBe("$1M");
  });
});

describe("dates and numbers", () => {
  it("formats dates as Mar 12, 2026", () => {
    expect(date("2026-03-12")).toBe("Mar 12, 2026");
    expect(date("2026-03-12T14:30:00")).toBe("Mar 12, 2026");
    expect(date(null)).toBe("–");
    expect(shortDate("2026-12-05")).toBe("Dec 5");
    expect(dateTime("2026-03-12T14:30:00")).toBe("Mar 12, 2026, 2:30 PM");
    expect(dateTime("2026-03-12T00:05:00")).toBe("Mar 12, 2026, 12:05 AM");
  });
  it("adds days across months and years", () => {
    expect(addDays("2026-12-20", 30)).toBe("2027-01-19");
  });
  it("formats percentages, plurals and initials", () => {
    expect(percent(40)).toBe("40%");
    expect(percent(null)).toBe("–");
    expect(plural(1, "deal")).toBe("1 deal");
    expect(plural(3, "activity", "activities")).toBe("3 activities");
    expect(initials("Emeka Nwosu")).toBe("EN");
    expect(initials("Cher")).toBe("C");
    expect(initials(null)).toBe("");
  });
  it("reads typed dollars as cents", () => {
    expect(dollarsToCents("48,200")).toBe(4_820_000);
    expect(dollarsToCents("$1,000.50")).toBe(100_050);
  });
});
