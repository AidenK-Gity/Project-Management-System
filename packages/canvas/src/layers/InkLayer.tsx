import type { Stroke } from "@pms/core";
import { strokeToPath } from "../strokePath";
import type { Viewport } from "../geometry";

/** Committed strokes. Deliberately separate from LiveInkLayer: this layer
 *  only re-renders when a stroke is added/removed/erased, never on every
 *  pointermove of the stroke currently being drawn. */
export function InkLayer({ strokes, viewport }: { strokes: Stroke[]; viewport: Viewport }) {
  return (
    <svg
      style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}
      width="100%"
      height="100%"
    >
      <g transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.scale})`}>
        {strokes.map((stroke) => (
          <path key={stroke.id} d={strokeToPath(stroke.points, stroke)} fill={stroke.color} />
        ))}
      </g>
    </svg>
  );
}
