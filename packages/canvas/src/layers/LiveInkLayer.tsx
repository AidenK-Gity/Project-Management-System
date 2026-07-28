import { strokeToPath } from "../strokePath";
import type { Viewport } from "../geometry";
import type { InProgressStroke } from "../types";

/** The one stroke currently being drawn. Isolated in its own layer so the
 *  rest of the canvas (potentially hundreds of items/strokes) never
 *  re-renders on pointermove — only this small SVG does. */
export function LiveInkLayer({ stroke, viewport }: { stroke: InProgressStroke | null; viewport: Viewport }) {
  if (!stroke || stroke.points.length < 3) return null;
  return (
    <svg
      style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}
      width="100%"
      height="100%"
    >
      <g transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.scale})`}>
        <path d={strokeToPath(stroke.points, stroke)} fill={stroke.color} />
      </g>
    </svg>
  );
}
