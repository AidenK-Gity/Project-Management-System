/**
 * Length-prefixed framing for the append-only doc update log
 * (`<appData>/projects/<id>/doc.updates.bin`). Pure functions so they're
 * unit-testable without touching the filesystem or Tauri.
 */

export function encodeFrame(bytes: Uint8Array): Uint8Array {
  const frame = new Uint8Array(4 + bytes.byteLength);
  new DataView(frame.buffer).setUint32(0, bytes.byteLength, true);
  frame.set(bytes, 4);
  return frame;
}

export function decodeFrames(buf: Uint8Array): Uint8Array[] {
  const frames: Uint8Array[] = [];
  let offset = 0;
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  while (offset + 4 <= buf.byteLength) {
    const len = view.getUint32(offset, true);
    offset += 4;
    if (offset + len > buf.byteLength) break; // truncated trailing frame — ignore
    frames.push(buf.slice(offset, offset + len));
    offset += len;
  }
  return frames;
}
