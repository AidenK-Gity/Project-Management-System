import type { NewProjectMeta, ProjectMeta } from "../model/types";

/** Append-only update log for one project's Y.Doc, compacted periodically. */
export interface DocStore {
  loadUpdates(projectId: string): Promise<Uint8Array[]>;
  appendUpdate(projectId: string, update: Uint8Array): Promise<void>;
  /** Replace the whole log with a single compacted snapshot. */
  compact(projectId: string, snapshot: Uint8Array): Promise<void>;
  /** Approximate on-disk size of the update log, used to decide when to compact. */
  logSize(projectId: string): Promise<number>;
  deleteDoc(projectId: string): Promise<void>;
}

export interface SavedAsset {
  hash: string;
  ext: string;
}

export interface AssetStore {
  saveAsset(projectId: string, bytes: Uint8Array, ext: string): Promise<SavedAsset>;
  /** A URL usable directly as an <img src>. */
  assetUrl(projectId: string, hash: string, ext: string): Promise<string>;
  deleteProjectAssets(projectId: string): Promise<void>;
}

export interface ProjectIndex {
  list(): Promise<ProjectMeta[]>;
  create(meta: NewProjectMeta): Promise<ProjectMeta>;
  update(id: string, patch: Partial<ProjectMeta>): Promise<void>;
  remove(id: string): Promise<void>;
  reorder(orderedIds: string[]): Promise<void>;
}

export interface WorkArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** No-ops on platforms/browsers that can't control a native window. */
export interface WindowControl {
  readonly supported: boolean;
  setAlwaysOnTop(value: boolean): Promise<void>;
  setDecorations(value: boolean): Promise<void>;
  setSkipTaskbar(value: boolean): Promise<void>;
  setSize(width: number, height: number): Promise<void>;
  setPosition(x: number, y: number): Promise<void>;
  getPosition(): Promise<{ x: number; y: number }>;
  startDragging(): Promise<void>;
  getWorkArea(): Promise<WorkArea>;
  onCloseRequested(cb: () => void): () => void;
}

export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
}

export type PlatformKind = "tauri" | "browser";

export interface Platform {
  readonly kind: PlatformKind;
  readonly docStore: DocStore;
  readonly assetStore: AssetStore;
  readonly projectIndex: ProjectIndex;
  readonly window: WindowControl;
  readonly settings: KeyValueStore;
}
