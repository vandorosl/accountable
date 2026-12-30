/**
 * Whole-number ticks for a count axis: at most five, evenly spaced, the last one at or just
 * above the highest count. With 1 deal a month at most the axis stops at 2; with 13 it runs
 * 0, 4, 8, 12, 16 rather than ending on an odd 13 squeezed against 12.
 */
export function countTicks(highest: number): number[] {
  const top = Math.max(2, Math.ceil(highest));
  const step = Math.ceil(top / 4);
  const end = step * Math.ceil(top / step);
  return Array.from({ length: end / step + 1 }, (_, i) => i * step);
}
