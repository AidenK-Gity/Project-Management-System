import { describe, expect, it } from "vitest";
import { decodeFrames, encodeFrame } from "../frame";

describe("frame", () => {
  it("round-trips a single frame", () => {
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    const framed = encodeFrame(bytes);
    const [decoded] = decodeFrames(framed);
    expect(decoded).toEqual(bytes);
  });

  it("round-trips multiple concatenated frames", () => {
    const a = new Uint8Array([1, 2, 3]);
    const b = new Uint8Array([]);
    const c = new Uint8Array(300).fill(9);
    const buf = new Uint8Array([...encodeFrame(a), ...encodeFrame(b), ...encodeFrame(c)]);
    const frames = decodeFrames(buf);
    expect(frames).toHaveLength(3);
    expect(frames[0]).toEqual(a);
    expect(frames[1]).toEqual(b);
    expect(frames[2]).toEqual(c);
  });

  it("ignores a truncated trailing frame instead of throwing", () => {
    const a = new Uint8Array([1, 2, 3]);
    const full = encodeFrame(a);
    // Simulate a crash mid-write: only part of a second frame's header made it to disk.
    const truncated = new Uint8Array([...full, 0, 0]);
    const frames = decodeFrames(truncated);
    expect(frames).toHaveLength(1);
    expect(frames[0]).toEqual(a);
  });

  it("returns no frames for an empty buffer", () => {
    expect(decodeFrames(new Uint8Array())).toEqual([]);
  });
});
