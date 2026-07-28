import { describe, expect, it } from "vitest";
import { ProjectDoc } from "../project-doc";
import type { TextItem } from "../types";

type NewTextItem = Omit<TextItem, "id" | "createdAt" | "updatedAt">;

function makeItem(overrides: Partial<Omit<NewTextItem, "type">> = {}): NewTextItem {
  return {
    type: "text",
    x: 10,
    y: 20,
    w: 100,
    h: 40,
    rotation: 0,
    z: 1,
    locked: false,
    text: "hello",
    fontSize: 16,
    color: "#000000",
    ...overrides,
  };
}

describe("ProjectDoc", () => {
  it("adds and reads back an item", () => {
    const doc = new ProjectDoc("p1");
    const item = doc.addItem(makeItem());
    expect(doc.getItem(item.id)).toMatchObject({ text: "hello", x: 10, y: 20 });
    expect(doc.listItems()).toHaveLength(1);
  });

  it("updates an item in place and bumps updatedAt", async () => {
    const doc = new ProjectDoc("p1");
    const item = doc.addItem(makeItem());
    const before = item.updatedAt;
    await new Promise((r) => setTimeout(r, 5));
    doc.updateItem(item.id, { x: 999 });
    const updated = doc.getItem(item.id);
    expect(updated?.x).toBe(999);
    expect(updated?.updatedAt).toBeGreaterThan(before);
  });

  it("removing an item cascades to connectors that reference it", () => {
    const doc = new ProjectDoc("p1");
    const a = doc.addItem(makeItem());
    const b = doc.addItem(makeItem());
    const connector = doc.addConnector({
      fromId: a.id,
      fromAnchor: "right",
      toId: b.id,
      toAnchor: "left",
      label: null,
      color: "#333",
    });
    expect(doc.listConnectors()).toHaveLength(1);
    doc.removeItem(a.id);
    expect(doc.listConnectors()).toHaveLength(0);
    expect(doc.connectors.get(connector.id)).toBeUndefined();
  });

  it("undo reverts the last transaction and redo re-applies it", async () => {
    // Actions inside Y.UndoManager's captureTimeout (300ms) coalesce into one
    // undo step, matching a drag/resize gesture. A real gap between actions
    // (as here) is what makes them two distinct, separately-undoable steps.
    const doc = new ProjectDoc("p1");
    const item = doc.addItem(makeItem());
    await new Promise((r) => setTimeout(r, 350));
    doc.updateItem(item.id, { x: 500 });
    expect(doc.getItem(item.id)?.x).toBe(500);

    doc.undo();
    expect(doc.getItem(item.id)?.x).toBe(10);

    doc.redo();
    expect(doc.getItem(item.id)?.x).toBe(500);
  });

  it("undo can walk all the way back to before the item existed", async () => {
    const doc = new ProjectDoc("p1");
    const item = doc.addItem(makeItem());
    await new Promise((r) => setTimeout(r, 350));
    doc.updateItem(item.id, { x: 500 });
    doc.undo(); // revert update
    doc.undo(); // revert add
    expect(doc.getItem(item.id)).toBeUndefined();
  });

  it("nextZ returns one above the highest existing item or stroke", () => {
    const doc = new ProjectDoc("p1");
    doc.addItem(makeItem({ z: 3 }));
    doc.addStroke({ points: [0, 0, 1], color: "#000", size: 2, thinning: 0.5, z: 7 });
    expect(doc.nextZ()).toBe(8);
  });

  it("observe fires when items/strokes/connectors change and stops after unsubscribe", () => {
    const doc = new ProjectDoc("p1");
    let calls = 0;
    const unsubscribe = doc.observe(() => calls++);
    doc.addItem(makeItem());
    expect(calls).toBeGreaterThan(0);
    const callsAfterFirst = calls;
    unsubscribe();
    doc.addItem(makeItem());
    expect(calls).toBe(callsAfterFirst);
  });
});
