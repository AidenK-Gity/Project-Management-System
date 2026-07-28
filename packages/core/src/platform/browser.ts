import { createId } from "../id";
import type { NewProjectMeta, ProjectMeta } from "../model/types";
import { sha256Hex } from "./hash";
import { openDb, reqToPromise, STORES, tx } from "./idb";
import type {
  AssetStore,
  DocStore,
  KeyValueStore,
  Platform,
  ProjectIndex,
  SavedAsset,
  WindowControl,
  WorkArea,
} from "./types";

/** Window controls are no-ops in a plain browser tab — there is no native window to move. */
class NoopWindowControl implements WindowControl {
  readonly supported = false;
  async setAlwaysOnTop(): Promise<void> {}
  async setDecorations(): Promise<void> {}
  async setSkipTaskbar(): Promise<void> {}
  async setSize(): Promise<void> {}
  async setPosition(): Promise<void> {}
  async getPosition(): Promise<{ x: number; y: number }> {
    return { x: 0, y: 0 };
  }
  async startDragging(): Promise<void> {}
  async getWorkArea(): Promise<WorkArea> {
    return { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };
  }
  onCloseRequested(): () => void {
    return () => {};
  }
}

class IdbDocStore implements DocStore {
  async loadUpdates(projectId: string): Promise<Uint8Array[]> {
    const db = await openDb();
    const snapshot = await tx(db, [STORES.docSnapshots], "readonly", (t) =>
      reqToPromise(t.objectStore(STORES.docSnapshots).get(projectId)),
    );
    const updates = await tx(db, [STORES.docUpdates], "readonly", async (t) => {
      const idx = t.objectStore(STORES.docUpdates).index("projectId");
      const rows: { bytes: Uint8Array }[] = await reqToPromise(idx.getAll(projectId));
      return rows;
    });
    const result: Uint8Array[] = [];
    if (snapshot) result.push((snapshot as { bytes: Uint8Array }).bytes);
    for (const row of updates) result.push(row.bytes);
    return result;
  }

  async appendUpdate(projectId: string, update: Uint8Array): Promise<void> {
    const db = await openDb();
    await tx(db, [STORES.docUpdates], "readwrite", (t) =>
      reqToPromise(t.objectStore(STORES.docUpdates).add({ projectId, bytes: update })),
    );
  }

  async compact(projectId: string, snapshot: Uint8Array): Promise<void> {
    const db = await openDb();
    await tx(db, [STORES.docSnapshots, STORES.docUpdates], "readwrite", async (t) => {
      t.objectStore(STORES.docSnapshots).put({ projectId, bytes: snapshot });
      const idx = t.objectStore(STORES.docUpdates).index("projectId");
      const keys: IDBValidKey[] = await reqToPromise(idx.getAllKeys(projectId));
      for (const key of keys) t.objectStore(STORES.docUpdates).delete(key);
    });
  }

  async logSize(projectId: string): Promise<number> {
    const updates = await this.loadUpdates(projectId);
    return updates.reduce((sum, u) => sum + u.byteLength, 0);
  }

  async deleteDoc(projectId: string): Promise<void> {
    const db = await openDb();
    await tx(db, [STORES.docSnapshots, STORES.docUpdates], "readwrite", async (t) => {
      t.objectStore(STORES.docSnapshots).delete(projectId);
      const idx = t.objectStore(STORES.docUpdates).index("projectId");
      const keys: IDBValidKey[] = await reqToPromise(idx.getAllKeys(projectId));
      for (const key of keys) t.objectStore(STORES.docUpdates).delete(key);
    });
  }
}

class IdbAssetStore implements AssetStore {
  async saveAsset(projectId: string, bytes: Uint8Array, ext: string): Promise<SavedAsset> {
    const hash = await sha256Hex(bytes);
    const db = await openDb();
    const key = `${projectId}::${hash}.${ext}`;
    await tx(db, [STORES.assets], "readwrite", (t) =>
      reqToPromise(t.objectStore(STORES.assets).put({ key, bytes, ext })),
    );
    return { hash, ext };
  }

  async assetUrl(projectId: string, hash: string, ext: string): Promise<string> {
    const db = await openDb();
    const key = `${projectId}::${hash}.${ext}`;
    const row = await tx(db, [STORES.assets], "readonly", (t) =>
      reqToPromise(t.objectStore(STORES.assets).get(key)),
    );
    if (!row) throw new Error(`asset not found: ${key}`);
    const blob = new Blob([(row as { bytes: Uint8Array }).bytes as BlobPart]);
    return URL.createObjectURL(blob);
  }

  async deleteProjectAssets(projectId: string): Promise<void> {
    const db = await openDb();
    await tx(db, [STORES.assets], "readwrite", async (t) => {
      const all: { key: string }[] = await reqToPromise(t.objectStore(STORES.assets).getAll());
      for (const row of all) {
        if (row.key.startsWith(`${projectId}::`)) t.objectStore(STORES.assets).delete(row.key);
      }
    });
  }
}

class IdbProjectIndex implements ProjectIndex {
  async list(): Promise<ProjectMeta[]> {
    const db = await openDb();
    const rows = await tx(db, [STORES.projects], "readonly", (t) =>
      reqToPromise(t.objectStore(STORES.projects).getAll()),
    );
    return (rows as ProjectMeta[]).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async create(meta: NewProjectMeta): Promise<ProjectMeta> {
    const db = await openDb();
    const existing = await this.list();
    const now = Date.now();
    const full: ProjectMeta = {
      id: createId(),
      name: meta.name,
      color: meta.color,
      icon: meta.icon,
      status: "active",
      dueDate: null,
      widgetFace: "thumbnail",
      sortOrder: existing.length,
      thumbPath: null,
      createdAt: now,
      updatedAt: now,
    };
    await tx(db, [STORES.projects], "readwrite", (t) =>
      reqToPromise(t.objectStore(STORES.projects).add(full)),
    );
    return full;
  }

  async update(id: string, patch: Partial<ProjectMeta>): Promise<void> {
    const db = await openDb();
    await tx(db, [STORES.projects], "readwrite", async (t) => {
      const store = t.objectStore(STORES.projects);
      const existing = (await reqToPromise(store.get(id))) as ProjectMeta | undefined;
      if (!existing) return;
      store.put({ ...existing, ...patch, updatedAt: Date.now() });
    });
  }

  async remove(id: string): Promise<void> {
    const db = await openDb();
    await tx(db, [STORES.projects], "readwrite", (t) =>
      reqToPromise(t.objectStore(STORES.projects).delete(id)),
    );
  }

  async reorder(orderedIds: string[]): Promise<void> {
    const db = await openDb();
    await tx(db, [STORES.projects], "readwrite", async (t) => {
      const store = t.objectStore(STORES.projects);
      for (let i = 0; i < orderedIds.length; i++) {
        const id = orderedIds[i]!;
        const existing = (await reqToPromise(store.get(id))) as ProjectMeta | undefined;
        if (existing) store.put({ ...existing, sortOrder: i });
      }
    });
  }
}

class IdbKeyValueStore implements KeyValueStore {
  async get<T>(key: string): Promise<T | undefined> {
    const db = await openDb();
    const row = await tx(db, [STORES.settings], "readonly", (t) =>
      reqToPromise(t.objectStore(STORES.settings).get(key)),
    );
    return (row as { value: T } | undefined)?.value;
  }

  async set<T>(key: string, value: T): Promise<void> {
    const db = await openDb();
    await tx(db, [STORES.settings], "readwrite", (t) =>
      reqToPromise(t.objectStore(STORES.settings).put({ key, value })),
    );
  }
}

export function createBrowserPlatform(): Platform {
  return {
    kind: "browser",
    docStore: new IdbDocStore(),
    assetStore: new IdbAssetStore(),
    projectIndex: new IdbProjectIndex(),
    window: new NoopWindowControl(),
    settings: new IdbKeyValueStore(),
  };
}
