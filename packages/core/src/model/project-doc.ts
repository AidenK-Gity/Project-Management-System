import * as Y from "yjs";
import { createId } from "../id";
import type { Connector, Item, Stroke } from "./types";

/**
 * `Omit` does not distribute over a union by itself (it collapses to the
 * fields common to every member), so a plain `Omit<Item, ...>` would only
 * accept the fields shared by every item type. This distributes it.
 */
type NewItemInput<T = Item> = T extends Item
  ? Omit<T, "id" | "createdAt" | "updatedAt"> & { id?: string }
  : never;

/**
 * Wraps one project's Y.Doc. Four top-level shared types: meta, items,
 * strokes (kept separate from items — high volume, different access
 * pattern) and connectors (store item ids, not coordinates, so arrows
 * track items that get dragged).
 */
export class ProjectDoc {
  readonly id: string;
  readonly doc: Y.Doc;
  readonly meta: Y.Map<unknown>;
  readonly items: Y.Map<Y.Map<unknown>>;
  readonly strokes: Y.Map<Y.Map<unknown>>;
  readonly connectors: Y.Map<Y.Map<unknown>>;
  readonly undoManager: Y.UndoManager;

  constructor(id: string, doc: Y.Doc = new Y.Doc()) {
    this.id = id;
    this.doc = doc;
    this.meta = doc.getMap("meta");
    this.items = doc.getMap("items");
    this.strokes = doc.getMap("strokes");
    this.connectors = doc.getMap("connectors");
    this.undoManager = new Y.UndoManager([this.items, this.strokes, this.connectors], {
      captureTimeout: 300,
    });
  }

  // ---- items ----------------------------------------------------------

  addItem(item: NewItemInput): Item {
    const now = Date.now();
    const id = item.id ?? createId();
    const full = { ...item, id, createdAt: now, updatedAt: now } as Item;
    const ymap = new Y.Map<unknown>();
    this.doc.transact(() => {
      for (const [k, v] of Object.entries(full)) ymap.set(k, v);
      this.items.set(id, ymap);
    });
    return full;
  }

  updateItem(id: string, patch: Partial<Item>): void {
    const ymap = this.items.get(id);
    if (!ymap) return;
    this.doc.transact(() => {
      for (const [k, v] of Object.entries(patch)) ymap.set(k, v);
      ymap.set("updatedAt", Date.now());
    });
  }

  removeItem(id: string): void {
    this.doc.transact(() => {
      this.items.delete(id);
      // Drop connectors that reference the deleted item.
      for (const [cid, cmap] of this.connectors.entries()) {
        if (cmap.get("fromId") === id || cmap.get("toId") === id) {
          this.connectors.delete(cid);
        }
      }
    });
  }

  getItem(id: string): Item | undefined {
    const ymap = this.items.get(id);
    return ymap ? (ymap.toJSON() as Item) : undefined;
  }

  listItems(): Item[] {
    return Array.from(this.items.values())
      .map((m) => m.toJSON() as Item)
      .sort((a, b) => a.z - b.z);
  }

  nextZ(): number {
    let max = 0;
    for (const m of this.items.values()) max = Math.max(max, (m.get("z") as number) ?? 0);
    for (const m of this.strokes.values()) max = Math.max(max, (m.get("z") as number) ?? 0);
    return max + 1;
  }

  // ---- strokes ----------------------------------------------------------

  addStroke(stroke: Omit<Stroke, "id" | "createdAt"> & { id?: string }): Stroke {
    const id = stroke.id ?? createId();
    const full = { ...stroke, id, createdAt: Date.now() } as Stroke;
    const ymap = new Y.Map<unknown>();
    this.doc.transact(() => {
      for (const [k, v] of Object.entries(full)) ymap.set(k, v);
      this.strokes.set(id, ymap);
    });
    return full;
  }

  removeStroke(id: string): void {
    this.doc.transact(() => this.strokes.delete(id));
  }

  listStrokes(): Stroke[] {
    return Array.from(this.strokes.values())
      .map((m) => m.toJSON() as Stroke)
      .sort((a, b) => a.z - b.z);
  }

  // ---- connectors --------------------------------------------------------

  addConnector(connector: Omit<Connector, "id"> & { id?: string }): Connector {
    const id = connector.id ?? createId();
    const full = { ...connector, id } as Connector;
    const ymap = new Y.Map<unknown>();
    this.doc.transact(() => {
      for (const [k, v] of Object.entries(full)) ymap.set(k, v);
      this.connectors.set(id, ymap);
    });
    return full;
  }

  removeConnector(id: string): void {
    this.doc.transact(() => this.connectors.delete(id));
  }

  listConnectors(): Connector[] {
    return Array.from(this.connectors.values()).map((m) => m.toJSON() as Connector);
  }

  // ---- undo/redo ----------------------------------------------------------

  undo(): void {
    this.undoManager.undo();
  }

  redo(): void {
    this.undoManager.redo();
  }

  // ---- persistence helpers ----------------------------------------------

  /** Apply a remote/stored update (from disk or a peer) to this doc. */
  applyUpdate(update: Uint8Array): void {
    Y.applyUpdate(this.doc, update);
  }

  /** Encode the full document state, used to write a compacted snapshot. */
  encodeSnapshot(): Uint8Array {
    return Y.encodeStateAsUpdate(this.doc);
  }

  /** Subscribe to any change under items/strokes/connectors (deep). */
  observe(cb: () => void): () => void {
    const handler = () => cb();
    this.items.observeDeep(handler);
    this.strokes.observeDeep(handler);
    this.connectors.observeDeep(handler);
    return () => {
      this.items.unobserveDeep(handler);
      this.strokes.unobserveDeep(handler);
      this.connectors.unobserveDeep(handler);
    };
  }

  destroy(): void {
    this.undoManager.destroy();
    this.doc.destroy();
  }
}
