import { describe, expect, it } from "vitest";
import { funnelBands } from "./funnel";

describe("funnel geometry", () => {
  it("narrows from each value to the next", () => {
    const bands = funnelBands([100, 80, 50, 30, 20], { maxWidth: 200, minWidth: 10 });
    expect(bands.map((b) => b.topWidth)).toEqual([200, 160, 100, 60, 40]);
    expect(bands[0].bottomWidth).toBe(160);
    expect(bands[3].bottomWidth).toBe(40);
  });
  it("ends in a spout", () => {
    const last = funnelBands([100, 50], { maxWidth: 200, minWidth: 10, spout: 0.72 })[1];
    expect(last.bottomWidth).toBeCloseTo(72);
  });
  it("never draws a band narrower than the minimum", () => {
    const bands = funnelBands([1_000_000, 10, 0], { maxWidth: 190, minWidth: 44 });
    expect(bands[1].topWidth).toBe(44);
    expect(bands[2].topWidth).toBe(44);
    expect(bands.every((b) => b.points.split(" ").length === 4)).toBe(true);
  });
  it("gives each stage its share of the first", () => {
    expect(funnelBands([200, 50]).map((b) => b.share)).toEqual([100, 25]);
    expect(funnelBands([0, 0]).map((b) => b.share)).toEqual([0, 0]);
  });
  it("stacks bands with a gap", () => {
    expect(funnelBands([3, 2, 1], { bandHeight: 40, gap: 4 }).map((b) => b.y)).toEqual([0, 44, 88]);
  });
});
