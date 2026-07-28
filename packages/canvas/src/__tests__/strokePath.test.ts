import { describe, expect, it } from "vitest";
import { getSvgPathFromOutline, toStrokePoints } from "../strokePath";

describe("toStrokePoints", () => {
  it("groups a flat [x,y,pressure,...] array into triples", () => {
    const flat = [0, 0, 1, 10, 5, 0.5, 20, 10, 0.8];
    expect(toStrokePoints(flat)).toEqual([
      [0, 0, 1],
      [10, 5, 0.5],
      [20, 10, 0.8],
    ]);
  });

  it("returns an empty array for empty input", () => {
    expect(toStrokePoints([])).toEqual([]);
  });
});

describe("getSvgPathFromOutline", () => {
  it("returns an empty string for an empty outline", () => {
    expect(getSvgPathFromOutline([])).toBe("");
  });

  it("produces a path starting with M and ending with Z for a simple polygon", () => {
    const path = getSvgPathFromOutline([
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ]);
    expect(path.startsWith("M 0 0 Q")).toBe(true);
    expect(path.endsWith("Z")).toBe(true);
  });
});
