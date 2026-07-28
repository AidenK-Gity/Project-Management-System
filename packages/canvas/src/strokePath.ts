import { getStroke } from "perfect-freehand";

export interface StrokeStyle {
  color: string;
  size: number;
  thinning: number;
}

/** flat [x,y,pressure,...] -> perfect-freehand's [x,y,pressure][] input shape. */
export function toStrokePoints(flat: number[]): number[][] {
  const points: number[][] = [];
  for (let i = 0; i + 2 < flat.length + 1 && i + 2 <= flat.length; i += 3) {
    points.push([flat[i]!, flat[i + 1]!, flat[i + 2]!]);
  }
  return points;
}

/**
 * Standard perfect-freehand recipe: turn the polygon outline getStroke()
 * returns into a smoothed SVG path using quadratic curves through
 * midpoints, so the ink doesn't look faceted.
 */
export function getSvgPathFromOutline(outline: number[][]): string {
  if (outline.length === 0) return "";
  const d = outline.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length]!;
      acc.push(x0!, y0!, (x0! + x1!) / 2, (y0! + y1!) / 2);
      return acc;
    },
    ["M", outline[0]![0], outline[0]![1], "Q"] as (string | number)[],
  );
  return d.join(" ") + " Z";
}

export function strokeToPath(flatPoints: number[], style: Pick<StrokeStyle, "size" | "thinning">): string {
  const outline = getStroke(toStrokePoints(flatPoints), {
    size: style.size,
    thinning: style.thinning,
    smoothing: 0.5,
    streamline: 0.5,
  });
  return getSvgPathFromOutline(outline);
}
