import { createId } from "../id";
import type { NewProjectMeta, ProjectMeta, ProjectStatus } from "../model/types";
import { decodeFrames, encodeFrame } from "./frame";
import { sha256Hex } from "./hash";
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

// All Tauri imports are dynamic so this module has zero effect when bundled
// into a context that never calls createTauriPlatform() (e.g. the browser
// dev server, or vitest).

async function fs() {
  return import("@tauri-apps/plugin-fs");
}
async function pathApi() {
  return import("@tauri-apps/api/path");
}

async function projectDir(projectId: string): Promise<string> {
  const { appDataDir, join } = await pathApi();
  return join(await appDataDir(), "projects", projectId);
}

async function ensureDir(dir: string): Promise<void> {
  const { exists, mkdir } = await fs();
  if (!(await exists(dir))) await mkdir(dir, { recursive: true });
}

class TauriDocStore implements DocStore {
  private async updatesPath(projectId: string): Promise<string> {
    const { join } = await pathApi();
    return join(await projectDir(projectId), "doc.updates.bin");
  }
  private async snapshotPath(projectId: string): Promise<string> {
    const { join } = await pathApi();
    return join(await projectDir(projectId), "doc.snapshot.bin");
  }

  async loadUpdates(projectId: string): Promise<Uint8Array[]> {
    const { exists, readFile } = await fs();
    const result: Uint8Array[] = [];
    const snap = await this.snapshotPath(projectId);
    if (await exists(snap)) result.push(await readFile(snap));
    const updatesPath = await this.updatesPath(projectId);
    if (await exists(updatesPath)) {
      result.push(...decodeFrames(await readFile(updatesPath)));
    }
    return result;
  }

  async appendUpdate(projectId: string, update: Uint8Array): Promise<void> {
    const { open } = await fs();
    await ensureDir(await projectDir(projectId));
    const path = await this.updatesPath(projectId);
    const handle = await open(path, { append: true, write: true, create: true });
    try {
      await handle.write(encodeFrame(update));
    } finally {
      await handle.close();
    }
  }

  async compact(projectId: string, snapshot: Uint8Array): Promise<void> {
    const { exists, writeFile, remove } = await fs();
    await ensureDir(await projectDir(projectId));
    await writeFile(await this.snapshotPath(projectId), snapshot);
    const updatesPath = await this.updatesPath(projectId);
    if (await exists(updatesPath)) await remove(updatesPath);
  }

  async logSize(projectId: string): Promise<number> {
    const { exists, stat } = await fs();
    const path = await this.updatesPath(projectId);
    if (!(await exists(path))) return 0;
    const info = await stat(path);
    return info.size;
  }

  async deleteDoc(projectId: string): Promise<void> {
    const { exists, remove } = await fs();
    const dir = await projectDir(projectId);
    if (await exists(dir)) await remove(dir, { recursive: true });
  }
}

class TauriAssetStore implements AssetStore {
  private async assetsDir(projectId: string): Promise<string> {
    const { join } = await pathApi();
    return join(await projectDir(projectId), "assets");
  }

  async saveAsset(projectId: string, bytes: Uint8Array, ext: string): Promise<SavedAsset> {
    const { writeFile } = await fs();
    const { join } = await pathApi();
    const hash = await sha256Hex(bytes);
    const dir = await this.assetsDir(projectId);
    await ensureDir(dir);
    await writeFile(await join(dir, `${hash}.${ext}`), bytes);
    return { hash, ext };
  }

  async assetUrl(projectId: string, hash: string, ext: string): Promise<string> {
    const { join } = await pathApi();
    const { convertFileSrc } = await import("@tauri-apps/api/core");
    const path = await join(await this.assetsDir(projectId), `${hash}.${ext}`);
    return convertFileSrc(path);
  }

  async deleteProjectAssets(projectId: string): Promise<void> {
    const { exists, remove } = await fs();
    const dir = await this.assetsDir(projectId);
    if (await exists(dir)) await remove(dir, { recursive: true });
  }
}

let sqlDbPromise: Promise<import("@tauri-apps/plugin-sql").default> | null = null;

async function getSqlDb() {
  if (!sqlDbPromise) {
    sqlDbPromise = (async () => {
      const { default: Database } = await import("@tauri-apps/plugin-sql");
      const db = await Database.load("sqlite:pms.db");
      await db.execute(`
        CREATE TABLE IF NOT EXISTS projects (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          color TEXT NOT NULL,
          icon TEXT NOT NULL,
          status TEXT NOT NULL,
          due_date INTEGER,
          widget_face TEXT NOT NULL,
          sort_order INTEGER NOT NULL,
          thumb_path TEXT,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        )
      `);
      return db;
    })();
  }
  return sqlDbPromise;
}

interface ProjectRow {
  id: string;
  name: string;
  color: string;
  icon: string;
  status: ProjectStatus;
  due_date: number | null;
  widget_face: ProjectMeta["widgetFace"];
  sort_order: number;
  thumb_path: string | null;
  created_at: number;
  updated_at: number;
}

function rowToMeta(row: ProjectRow): ProjectMeta {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    status: row.status,
    dueDate: row.due_date,
    widgetFace: row.widget_face,
    sortOrder: row.sort_order,
    thumbPath: row.thumb_path,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

class TauriProjectIndex implements ProjectIndex {
  async list(): Promise<ProjectMeta[]> {
    const db = await getSqlDb();
    const rows = await db.select<ProjectRow[]>("SELECT * FROM projects ORDER BY sort_order ASC");
    return rows.map(rowToMeta);
  }

  async create(meta: NewProjectMeta): Promise<ProjectMeta> {
    const db = await getSqlDb();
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
    await db.execute(
      `INSERT INTO projects (id, name, color, icon, status, due_date, widget_face, sort_order, thumb_path, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        full.id,
        full.name,
        full.color,
        full.icon,
        full.status,
        full.dueDate,
        full.widgetFace,
        full.sortOrder,
        full.thumbPath,
        full.createdAt,
        full.updatedAt,
      ],
    );
    return full;
  }

  async update(id: string, patch: Partial<ProjectMeta>): Promise<void> {
    const db = await getSqlDb();
    const existingRows = await db.select<ProjectRow[]>("SELECT * FROM projects WHERE id = $1", [id]);
    const existing = existingRows[0];
    if (!existing) return;
    const merged = { ...rowToMeta(existing), ...patch, updatedAt: Date.now() };
    await db.execute(
      `UPDATE projects SET name=$2, color=$3, icon=$4, status=$5, due_date=$6, widget_face=$7,
       sort_order=$8, thumb_path=$9, updated_at=$10 WHERE id=$1`,
      [
        merged.id,
        merged.name,
        merged.color,
        merged.icon,
        merged.status,
        merged.dueDate,
        merged.widgetFace,
        merged.sortOrder,
        merged.thumbPath,
        merged.updatedAt,
      ],
    );
  }

  async remove(id: string): Promise<void> {
    const db = await getSqlDb();
    await db.execute("DELETE FROM projects WHERE id = $1", [id]);
  }

  async reorder(orderedIds: string[]): Promise<void> {
    const db = await getSqlDb();
    for (let i = 0; i < orderedIds.length; i++) {
      await db.execute("UPDATE projects SET sort_order = $2 WHERE id = $1", [orderedIds[i], i]);
    }
  }
}

class TauriWindowControl implements WindowControl {
  readonly supported = true;

  private async win() {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    return getCurrentWindow();
  }

  async setAlwaysOnTop(value: boolean): Promise<void> {
    (await this.win()).setAlwaysOnTop(value);
  }
  async setDecorations(value: boolean): Promise<void> {
    (await this.win()).setDecorations(value);
  }
  async setSkipTaskbar(value: boolean): Promise<void> {
    (await this.win()).setSkipTaskbar(value);
  }
  async setSize(width: number, height: number): Promise<void> {
    const { LogicalSize } = await import("@tauri-apps/api/window");
    (await this.win()).setSize(new LogicalSize(width, height));
  }
  async setPosition(x: number, y: number): Promise<void> {
    const { LogicalPosition } = await import("@tauri-apps/api/window");
    (await this.win()).setPosition(new LogicalPosition(x, y));
  }
  async getPosition(): Promise<{ x: number; y: number }> {
    const pos = await (await this.win()).outerPosition();
    return { x: pos.x, y: pos.y };
  }
  async startDragging(): Promise<void> {
    (await this.win()).startDragging();
  }
  async getWorkArea(): Promise<WorkArea> {
    // currentMonitor() is a free function keyed off the calling webview's
    // window, not a method on the Window instance.
    const { currentMonitor } = await import("@tauri-apps/api/window");
    const monitor = await currentMonitor();
    if (!monitor) return { x: 0, y: 0, width: 1280, height: 800 };
    const { position, size } = monitor.workArea;
    return { x: position.x, y: position.y, width: size.width, height: size.height };
  }
  onCloseRequested(cb: () => void): () => void {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    this.win().then(async (w) => {
      if (cancelled) return;
      unlisten = await w.onCloseRequested(() => cb());
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }
}

class TauriKeyValueStore implements KeyValueStore {
  private storePromise: Promise<import("@tauri-apps/plugin-store").Store> | null = null;

  private async store() {
    if (!this.storePromise) {
      this.storePromise = import("@tauri-apps/plugin-store").then(({ load }) => load("settings.json"));
    }
    return this.storePromise;
  }

  async get<T>(key: string): Promise<T | undefined> {
    return (await this.store()).get<T>(key);
  }
  async set<T>(key: string, value: T): Promise<void> {
    const s = await this.store();
    await s.set(key, value);
    await s.save();
  }
}

export function createTauriPlatform(): Platform {
  return {
    kind: "tauri",
    docStore: new TauriDocStore(),
    assetStore: new TauriAssetStore(),
    projectIndex: new TauriProjectIndex(),
    window: new TauriWindowControl(),
    settings: new TauriKeyValueStore(),
  };
}
