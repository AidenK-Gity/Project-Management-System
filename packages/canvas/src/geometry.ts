import type { AnchorSide, Item } from "@pms/core";

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
}

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 4;

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

/** Screen-space (viewport container) coordinates -> canvas-space coordinates. */
export function screenToCanvas(viewport: Viewport, point: Point): Point {
  return {
    x: (point.x - viewport.x) / viewport.scale,
    y: (point.y - viewport.y) / viewport.scale,
  };
}

/** Canvas-space coordinates -> screen-space (viewport container) coordinates. */
export function canvasToScreen(viewport: Viewport, point: Point): Point {
  return {
    x: point.x * viewport.scale + viewport.x,
    y: point.y * viewport.scale + viewport.y,
  };
}

/**
 * Zoom the viewport by `factor`, keeping `pivot` (in screen coordinates —
 * typically the cursor position) visually fixed in place. This is what
 * makes scroll-to-zoom feel like it zooms "into" the cursor instead of the
 * canvas origin.
 */
export function zoomAt(viewport: Viewport, pivot: Point, factor: number): Viewport {
  const nextScale = clampScale(viewport.scale * factor);
  const appliedFactor = nextScale / viewport.scale;
  return {
    scale: nextScale,
    x: pivot.x - (pivot.x - viewport.x) * appliedFactor,
    y: pivot.y - (pivot.y - viewport.y) * appliedFactor,
  };
}

function rotatePoint(point: Point, center: Point, radians: number): Point {
  if (radians === 0) return point;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function rectCenter(rect: Rect): Point {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

/** True if `point` (canvas space) falls inside `rect`, accounting for rotation. */
export function hitTestRect(point: Point, rect: Rect): boolean {
  const center = rectCenter(rect);
  const local = rotatePoint(point, center, -(rect.rotation ?? 0));
  return local.x >= rect.x && local.x <= rect.x + rect.w && local.y >= rect.y && local.y <= rect.y + rect.h;
}

/** Topmost item (highest z) whose bounds contain `point`, or undefined. */
export function hitTestItems(point: Point, items: Item[]): Item | undefined {
  let best: Item | undefined;
  for (const item of items) {
    if (item.locked) continue;
    if (hitTestRect(point, item)) {
      if (!best || item.z > best.z) best = item;
    }
  }
  return best;
}

const ANCHOR_OFFSET: Record<Exclude<AnchorSide, "center">, (r: Rect) => Point> = {
  top: (r) => ({ x: r.x + r.w / 2, y: r.y }),
  right: (r) => ({ x: r.x + r.w, y: r.y + r.h / 2 }),
  bottom: (r) => ({ x: r.x + r.w / 2, y: r.y + r.h }),
  left: (r) => ({ x: r.x, y: r.y + r.h / 2 }),
};

/** Resolves a connector anchor to a live canvas-space point, following rotation. */
export function anchorPoint(rect: Rect, side: AnchorSide): Point {
  if (side === "center") return rectCenter(rect);
  const raw = ANCHOR_OFFSET[side](rect);
  const center = rectCenter(rect);
  return rotatePoint(raw, center, rect.rotation ?? 0);
}

/** Axis-aligned bounding box of a set of canvas points, for viewport culling / fit-to-content. */
export function boundsOf(points: Point[]): Rect | undefined {
  if (points.length === 0) return undefined;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** True if `rect` intersects the visible screen-space viewport bounds — used for culling. */
export function rectIntersectsViewport(rect: Rect, viewport: Viewport, viewportWidth: number, viewportHeight: number): boolean {
  const topLeft = canvasToScreen(viewport, { x: rect.x, y: rect.y });
  const bottomRight = canvasToScreen(viewport, { x: rect.x + rect.w, y: rect.y + rect.h });
  return topLeft.x <= viewportWidth && bottomRight.x >= 0 && topLeft.y <= viewportHeight && bottomRight.y >= 0;
}
