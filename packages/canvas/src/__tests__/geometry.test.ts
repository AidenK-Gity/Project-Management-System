import { describe, expect, it } from "vitest";
import {
  anchorPoint,
  canvasToScreen,
  clampScale,
  hitTestItems,
  hitTestRect,
  screenToCanvas,
  zoomAt,
  type Viewport,
} from "../geometry";
import type { Item, TextItem } from "@pms/core";

function textItem(overrides: Partial<TextItem> = {}): TextItem {
  return {
    id: "i1",
    type: "text",
    x: 100,
    y: 100,
    w: 200,
    h: 80,
    rotation: 0,
    z: 1,
    locked: false,
    text: "hi",
    fontSize: 16,
    color: "#000",
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

describe("screenToCanvas / canvasToScreen", () => {
  it("round-trips a point under a non-identity pan+zoom viewport", () => {
    const viewport: Viewport = { x: 137, y: -42, scale: 1.75 };
    const original = { x: 314, y: 271 };
    const screen = canvasToScreen(viewport, original);
    const back = screenToCanvas(viewport, screen);
    expect(back.x).toBeCloseTo(original.x, 9);
    expect(back.y).toBeCloseTo(original.y, 9);
  });

  it("identity viewport is a no-op", () => {
    const viewport: Viewport = { x: 0, y: 0, scale: 1 };
    expect(canvasToScreen(viewport, { x: 5, y: 9 })).toEqual({ x: 5, y: 9 });
  });
});

describe("clampScale", () => {
  it("clamps within [MIN_SCALE, MAX_SCALE]", () => {
    expect(clampScale(100)).toBeLessThanOrEqual(4);
    expect(clampScale(-5)).toBeGreaterThanOrEqual(0.1);
    expect(clampScale(1.5)).toBe(1.5);
  });
});

describe("zoomAt", () => {
  it("keeps the pivot point visually fixed after zooming", () => {
    const viewport: Viewport = { x: 0, y: 0, scale: 1 };
    const pivot = { x: 400, y: 300 };
    const canvasPointUnderCursor = screenToCanvas(viewport, pivot);

    const zoomed = zoomAt(viewport, pivot, 2);
    const canvasPointUnderCursorAfter = screenToCanvas(zoomed, pivot);

    expect(canvasPointUnderCursorAfter.x).toBeCloseTo(canvasPointUnderCursor.x, 9);
    expect(canvasPointUnderCursorAfter.y).toBeCloseTo(canvasPointUnderCursor.y, 9);
    expect(zoomed.scale).toBe(2);
  });
});

describe("hitTestRect", () => {
  it("detects a point inside an unrotated rect", () => {
    expect(hitTestRect({ x: 150, y: 130 }, textItem())).toBe(true);
  });

  it("detects a point outside an unrotated rect", () => {
    expect(hitTestRect({ x: 10, y: 10 }, textItem())).toBe(false);
  });

  it("accounts for rotation — a point outside the axis-aligned box can be inside a rotated rect", () => {
    // A 200x80 rect centered at (200,140), rotated 90°, becomes 80x200 in
    // screen terms. A point that's outside the *unrotated* footprint but
    // inside the rotated one must still hit.
    const item = textItem({ rotation: Math.PI / 2 });
    // Center is (200, 140). After a 90° rotation the rect's long axis runs
    // vertically, so a point 90px above center (still short of the 100px
    // half-width) should be a hit.
    expect(hitTestRect({ x: 200, y: 50 }, item)).toBe(true);
  });
});

describe("hitTestItems", () => {
  it("returns the topmost (highest z) item among overlapping candidates", () => {
    const back = textItem({ id: "back", z: 1 });
    const front = textItem({ id: "front", z: 5 });
    const result = hitTestItems({ x: 150, y: 130 }, [back, front] as Item[]);
    expect(result?.id).toBe("front");
  });

  it("skips locked items", () => {
    const locked = textItem({ id: "locked", z: 10, locked: true });
    const unlocked = textItem({ id: "unlocked", z: 1, locked: false });
    const result = hitTestItems({ x: 150, y: 130 }, [locked, unlocked] as Item[]);
    expect(result?.id).toBe("unlocked");
  });

  it("returns undefined when nothing is hit", () => {
    expect(hitTestItems({ x: -1000, y: -1000 }, [textItem()] as Item[])).toBeUndefined();
  });
});

describe("anchorPoint", () => {
  it("resolves the four cardinal anchors of an unrotated rect", () => {
    const rect = { x: 0, y: 0, w: 100, h: 50, rotation: 0 };
    expect(anchorPoint(rect, "top")).toEqual({ x: 50, y: 0 });
    expect(anchorPoint(rect, "right")).toEqual({ x: 100, y: 25 });
    expect(anchorPoint(rect, "bottom")).toEqual({ x: 50, y: 50 });
    expect(anchorPoint(rect, "left")).toEqual({ x: 0, y: 25 });
    expect(anchorPoint(rect, "center")).toEqual({ x: 50, y: 25 });
  });

  it("a connector anchor tracks the item's rotation, so arrows follow a rotated item", () => {
    const rect = { x: -50, y: -25, w: 100, h: 50, rotation: Math.PI / 2 };
    // Unrotated "right" anchor would be (50, 0); after a 90° rotation
    // around the origin (the rect's center), it moves to (0, 50).
    const p = anchorPoint(rect, "right");
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.y).toBeCloseTo(50, 9);
  });
});
