import type { Deal, Pipeline, PipelineColumn, Totals } from "../api/types";
import { DEFAULT_PROBABILITY, isOpen, type Stage } from "./stages";

/** The same sums the backend does: expected revenue is rounded once per group. */
export function totals(deals: Deal[]): Totals {
  return {
    count: deals.length,
    value_cents: deals.reduce((sum, d) => sum + d.value_cents, 0),
    expected_revenue_cents: Math.round(deals.reduce((sum, d) => sum + d.value_cents * d.probability, 0) / 100),
  };
}

/** A deal as it will be once it has moved to `stage` (spec R-6, R-7). */
export function movedDeal(deal: Deal, stage: Stage, today: string): Deal {
  if (deal.stage === stage) return deal;
  const probability = DEFAULT_PROBABILITY[stage];
  const close_date = stage === "won" || stage === "lost" ? today : deal.close_date;
  return {
    ...deal,
    stage,
    probability,
    close_date,
    expected_revenue_cents: Math.round((deal.value_cents * probability) / 100),
    late: isOpen(stage) && close_date !== null && close_date < today,
  };
}

/** Rebuild the board from an order of deal ids per stage, recalculating every total. */
export function boardFromOrder(board: Pipeline, order: Record<Stage, number[]>, today: string): Pipeline {
  const byId = new Map<number, Deal>();
  board.columns.forEach((c) => c.deals.forEach((d) => byId.set(d.id, d)));
  const columns: PipelineColumn[] = board.columns.map((column) => {
    const deals = (order[column.stage] ?? [])
      .map((id) => byId.get(id))
      .filter((d): d is Deal => d !== undefined)
      .map((d, position) => ({ ...movedDeal(d, column.stage, today), position }));
    return { ...column, deals, ...totals(deals) };
  });
  const openDeals = columns.filter((c) => isOpen(c.stage)).flatMap((c) => c.deals);
  return { columns, open: totals(openDeals) };
}

export function orderOf(board: Pipeline): Record<Stage, number[]> {
  return Object.fromEntries(board.columns.map((c) => [c.stage, c.deals.map((d) => d.id)])) as Record<
    Stage,
    number[]
  >;
}

/** Move one card to `index` in `stage`'s column. */
export function moveCard(board: Pipeline, dealId: number, stage: Stage, index: number, today: string): Pipeline {
  const order = orderOf(board);
  for (const s of Object.keys(order) as Stage[]) order[s] = order[s].filter((id) => id !== dealId);
  const target = order[stage] ?? [];
  const at = Math.max(0, Math.min(index, target.length));
  order[stage] = [...target.slice(0, at), dealId, ...target.slice(at)];
  return boardFromOrder(board, order, today);
}
