import { describe, expect, it, vi } from "vitest";
import type { DocStore } from "../../platform/types";
import { PersistedProjectDoc } from "../store";

class FakeDocStore implements DocStore {
  updates: Uint8Array[] = [];
  snapshot: Uint8Array | null = null;
  compactCalls = 0;

  async loadUpdates(): Promise<Uint8Array[]> {
    return this.snapshot ? [this.snapshot, ...this.updates] : [...this.updates];
  }
  async appendUpdate(_projectId: string, update: Uint8Array): Promise<void> {
    this.updates.push(update);
  }
  async compact(_projectId: string, snapshot: Uint8Array): Promise<void> {
    this.compactCalls++;
    this.snapshot = snapshot;
    this.updates = [];
  }
  async logSize(): Promise<number> {
    return this.updates.reduce((sum, u) => sum + u.byteLength, 0);
  }
  async deleteDoc(): Promise<void> {
    this.updates = [];
    this.snapshot = null;
  }
}

describe("PersistedProjectDoc", () => {
  it("appends local edits to the store on flush", async () => {
    vi.useFakeTimers();
    const store = new FakeDocStore();
    const doc = await PersistedProjectDoc.load(store, "p1");
    doc.projectDoc.addItem({
      type: "note",
      x: 0,
      y: 0,
      w: 10,
      h: 10,
      rotation: 0,
      z: 1,
      locked: false,
      text: "note",
      color: "#fff",
    });
    await vi.runAllTimersAsync();
    expect(store.updates.length).toBeGreaterThan(0);
    vi.useRealTimers();
  });

  it("a second doc loaded from the same store sees the persisted item", async () => {
    vi.useFakeTimers();
    const store = new FakeDocStore();
    const doc1 = await PersistedProjectDoc.load(store, "p1");
    const item = doc1.projectDoc.addItem({
      type: "note",
      x: 1,
      y: 2,
      w: 10,
      h: 10,
      rotation: 0,
      z: 1,
      locked: false,
      text: "persisted",
      color: "#fff",
    });
    await vi.runAllTimersAsync();
    vi.useRealTimers();

    const doc2 = await PersistedProjectDoc.load(store, "p1");
    const restored = doc2.projectDoc.getItem(item.id);
    expect(restored?.type === "note" && restored.text).toBe("persisted");
  });

  it("compacts the log once it crosses the size threshold", async () => {
    vi.useFakeTimers();
    const store = new FakeDocStore();
    // Force logSize to report over the 2MB threshold after the next append.
    store.logSize = async () => 3 * 1024 * 1024;
    const doc = await PersistedProjectDoc.load(store, "p1");
    doc.projectDoc.addItem({
      type: "note",
      x: 0,
      y: 0,
      w: 10,
      h: 10,
      rotation: 0,
      z: 1,
      locked: false,
      text: "note",
      color: "#fff",
    });
    await vi.runAllTimersAsync();
    expect(store.compactCalls).toBe(1);
    vi.useRealTimers();
  });

  it("remote-loaded updates do not get re-appended as if they were local edits", async () => {
    vi.useFakeTimers();
    const store = new FakeDocStore();
    const doc1 = await PersistedProjectDoc.load(store, "p1");
    doc1.projectDoc.addItem({
      type: "note",
      x: 0,
      y: 0,
      w: 10,
      h: 10,
      rotation: 0,
      z: 1,
      locked: false,
      text: "a",
      color: "#fff",
    });
    await vi.runAllTimersAsync();
    const countAfterFirstSave = store.updates.length;

    // Loading a second doc from the same log must not write anything back.
    await PersistedProjectDoc.load(store, "p1");
    await vi.runAllTimersAsync();
    expect(store.updates.length).toBe(countAfterFirstSave);
    vi.useRealTimers();
  });
});
