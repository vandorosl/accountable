import { describe, expect, it } from "vitest";
import type { Deal, Pipeline } from "../api/types";
import { expectedCents, moveCard, putBack, totals } from "./pipeline";
import { STAGES, type Stage } from "./stages";

const TODAY = "2026-06-15";

function deal(id: number, stage: Stage, value: number, probability: number, close_date: string | null = "2026-07-01"): Deal {
  return {
    id,
    name: `D${id}`,
    organization: null,
    main_contact: null,
    stage,
    position: 0,
    value_cents: value,
    probability,
    expected_revenue_cents: Math.round((value * probability) / 100),
    close_date,
    late: false,
  };
}

function board(deals: Deal[]): Pipeline {
  const columns = STAGES.map((stage) => {
    const ds = deals.filter((d) => d.stage === stage);
    return { stage, label: stage, deals: ds, ...totals(ds) };
  });
  return { columns, open: totals(deals.filter((d) => !["won", "lost"].includes(d.stage))) };
}

const start = board([deal(1, "new", 10_000_00, 5), deal(2, "new", 20_000_00, 5), deal(3, "proposal", 30_000_00, 40)]);
const col = (b: Pipeline, s: Stage) => b.columns.find((c) => c.stage === s)!;

describe("moving a card on the board", () => {
  it("reorders within a column", () => {
    const after = moveCard(start, 1, "new", 1, TODAY);
    expect(col(after, "new").deals.map((d) => d.id)).toEqual([2, 1]);
    expect(col(after, "new").deals.map((d) => d.position)).toEqual([0, 1]);
  });

  it("moves across columns and recalculates every total", () => {
    const after = moveCard(start, 2, "proposal", 1, TODAY);
    expect(col(after, "new")).toMatchObject({ count: 1, value_cents: 10_000_00, expected_revenue_cents: 500_00 });
    const proposal = col(after, "proposal");
    expect(proposal.deals.map((d) => d.id)).toEqual([3, 2]);
    expect(proposal.deals[1].probability).toBe(40);
    expect(proposal).toMatchObject({ count: 2, value_cents: 50_000_00, expected_revenue_cents: 20_000_00 });
    expect(after.open).toEqual({ count: 3, value_cents: 60_000_00, expected_revenue_cents: 20_500_00 });
  });

  it("closes a deal moved to Won: probability 100, close date today, out of the open totals", () => {
    const after = moveCard(start, 3, "won", 0, TODAY);
    const won = col(after, "won").deals[0];
    expect(won).toMatchObject({ probability: 100, close_date: TODAY, late: false });
    expect(after.open).toEqual({ count: 2, value_cents: 30_000_00, expected_revenue_cents: 1_500_00 });
  });

  it("marks a deal late when it reopens past its close date", () => {
    const lateBoard = board([deal(9, "lost", 1_000_00, 0, "2026-01-01")]);
    expect(moveCard(lateBoard, 9, "proposal", 0, TODAY).columns[2].deals[0].late).toBe(true);
  });

  it("leaves the original board untouched, so a failed save can put it back", () => {
    const copy = JSON.parse(JSON.stringify(start));
    moveCard(start, 1, "won", 0, TODAY);
    expect(start).toEqual(copy);
  });

  it("clamps the index", () => {
    expect(col(moveCard(start, 1, "proposal", 99, TODAY), "proposal").deals.map((d) => d.id)).toEqual([3, 1]);
  });
});

describe("expected revenue", () => {
  it("rounds halves up, and a group adds up to its cards", () => {
    expect(expectedCents(250, 1)).toBe(3);
    expect(expectedCents(350, 1)).toBe(4);
    const ds = [deal(1, "new", 250, 1), deal(2, "new", 250, 1)];
    expect(totals(ds).expected_revenue_cents).toBe(6);
  });
});

describe("putBack", () => {
  it("undoes one move without undoing a later one, and keeps a hand-set probability", () => {
    const start = board([deal(1, "new", 10_000_00, 12), deal(2, "new", 20_000_00, 5)]);
    const original = start.columns[0].deals[0];
    const afterA = moveCard(start, 1, "won", 0, TODAY);
    const afterB = moveCard(afterA, 2, "qualified", 0, TODAY);
    const undone = putBack(afterB, original, 0, TODAY);
    expect(undone.columns.find((c) => c.stage === "new")!.deals.map((d) => [d.id, d.probability])).toEqual([[1, 12]]);
    expect(undone.columns.find((c) => c.stage === "qualified")!.deals.map((d) => d.id)).toEqual([2]);
    expect(undone.columns.find((c) => c.stage === "won")!.count).toBe(0);
  });
});
