import type { Viewport } from "../geometry";

const BASE_SPACING = 32;

/** Transform-aware dot grid: the pattern pans and scales with the viewport
 *  so the canvas reads as an infinite surface rather than a fixed backdrop. */
export function GridBackground({ viewport }: { viewport: Viewport }) {
  const spacing = BASE_SPACING * viewport.scale;
  const dotRadius = Math.max(1, viewport.scale);
  const offsetX = ((viewport.x % spacing) + spacing) % spacing;
  const offsetY = ((viewport.y % spacing) + spacing) % spacing;

  return (
    <svg
      width="100%"
      height="100%"
      style={{ position: "absolute", inset: 0, pointerEvents: "none", color: "var(--pms-grid-dot, #c7cad1)" }}
    >
      <defs>
        <pattern
          id="pms-grid-dots"
          width={spacing}
          height={spacing}
          patternUnits="userSpaceOnUse"
          patternTransform={`translate(${offsetX} ${offsetY})`}
        >
          <circle cx={spacing / 2} cy={spacing / 2} r={dotRadius} fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#pms-grid-dots)" />
    </svg>
  );
}
