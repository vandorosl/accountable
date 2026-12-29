export interface FunnelBand {
  topWidth: number;
  bottomWidth: number;
  y: number;
  /** SVG polygon points. */
  points: string;
  /** Share of the first stage's value, 0–100. */
  share: number;
}

export interface FunnelOptions {
  maxWidth?: number;
  minWidth?: number;
  bandHeight?: number;
  gap?: number;
  /** The last band narrows to this share of its top edge: the spout. */
  spout?: number;
}

/**
 * The geometry of a top-down funnel: each band's top edge is as wide as its value, its bottom
 * edge as wide as the next band's, so the shape narrows continuously (spec 4.5).
 */
export function funnelBands(values: number[], options: FunnelOptions = {}): FunnelBand[] {
  const { maxWidth = 190, minWidth = 44, bandHeight = 40, gap = 4, spout = 0.72 } = options;
  const top = Math.max(...values, 0);
  const width = (v: number) => (top > 0 ? Math.max(minWidth, (maxWidth * v) / top) : minWidth);
  const widths = values.map(width);
  const cx = maxWidth / 2;
  return values.map((value, i) => {
    const y = i * (bandHeight + gap);
    const topWidth = widths[i];
    const bottomWidth = i + 1 < widths.length ? Math.min(widths[i + 1], topWidth) : topWidth * spout;
    const r = (n: number) => Math.round(n * 10) / 10;
    const points = [
      `${r(cx - topWidth / 2)},${y}`,
      `${r(cx + topWidth / 2)},${y}`,
      `${r(cx + bottomWidth / 2)},${y + bandHeight}`,
      `${r(cx - bottomWidth / 2)},${y + bandHeight}`,
    ].join(" ");
    const first = values[0] ?? 0;
    return { topWidth, bottomWidth, y, points, share: first > 0 ? (value / first) * 100 : 0 };
  });
}
