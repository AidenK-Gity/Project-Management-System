import * as Y from "yjs";
import type { DocStore } from "../platform/types";
import { ProjectDoc } from "./project-doc";

const COMPACT_THRESHOLD_BYTES = 2 * 1024 * 1024; // 2MB, per plan
const SAVE_DEBOUNCE_MS = 400;

/**
 * Loads a project's Y.Doc from its DocStore, and keeps it persisted:
 * every local change is debounced and appended as one update; the log
 * is compacted to a single snapshot once it crosses the threshold.
 */
export class PersistedProjectDoc {
  readonly projectDoc: ProjectDoc;
  private readonly store: DocStore;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingUpdates: Uint8Array[] = [];
  private unsubscribeUpdate: () => void;

  private constructor(store: DocStore, projectDoc: ProjectDoc) {
    this.store = store;
    this.projectDoc = projectDoc;
    const handler = (update: Uint8Array, origin: unknown) => {
      if (origin === "remote-load") return;
      this.pendingUpdates.push(update);
      this.scheduleSave();
    };
    this.projectDoc.doc.on("update", handler);
    this.unsubscribeUpdate = () => this.projectDoc.doc.off("update", handler);
  }

  static async load(store: DocStore, projectId: string): Promise<PersistedProjectDoc> {
    const doc = new Y.Doc();
    const updates = await store.loadUpdates(projectId);
    doc.transact(() => {
      for (const u of updates) Y.applyUpdate(doc, u, "remote-load");
    }, "remote-load");
    const projectDoc = new ProjectDoc(projectId, doc);
    return new PersistedProjectDoc(store, projectDoc);
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.flush(), SAVE_DEBOUNCE_MS);
  }

  async flush(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.pendingUpdates.length === 0) return;
    const merged = Y.mergeUpdates(this.pendingUpdates);
    this.pendingUpdates = [];
    await this.store.appendUpdate(this.projectDoc.id, merged);
    const size = await this.store.logSize(this.projectDoc.id);
    if (size > COMPACT_THRESHOLD_BYTES) {
      await this.store.compact(this.projectDoc.id, this.projectDoc.encodeSnapshot());
    }
  }

  async destroy(): Promise<void> {
    await this.flush();
    this.unsubscribeUpdate();
    this.projectDoc.destroy();
  }
}
