import { describe, expect, it } from "vitest";
import { countTicks } from "./axis";

describe("countTicks", () => {
  it("stops at 2 for small counts", () => {
    expect(countTicks(0)).toEqual([0, 1, 2]);
    expect(countTicks(1)).toEqual([0, 1, 2]);
  });

  it("keeps every step the same, ending at or above the highest count", () => {
    expect(countTicks(4)).toEqual([0, 1, 2, 3, 4]);
    expect(countTicks(5)).toEqual([0, 2, 4, 6]);
    expect(countTicks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(countTicks(13)).toEqual([0, 4, 8, 12, 16]);
    for (let n = 0; n <= 60; n++) {
      const ticks = countTicks(n);
      const steps = new Set(ticks.slice(1).map((t, i) => t - ticks[i]));
      expect(steps.size).toBe(1);
      expect(ticks.length).toBeLessThanOrEqual(5);
      expect(ticks.at(-1)!).toBeGreaterThanOrEqual(n);
    }
  });
});
