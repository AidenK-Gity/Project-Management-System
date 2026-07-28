export type ItemType = "text" | "image" | "note" | "task" | "link" | "frame";

export interface BaseItem {
  id: string;
  type: ItemType;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  z: number;
  locked: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TextItem extends BaseItem {
  type: "text";
  text: string;
  fontSize: number;
  color: string;
}

export interface NoteItem extends BaseItem {
  type: "note";
  text: string;
  color: string;
}

export interface ImageItem extends BaseItem {
  type: "image";
  assetHash: string;
  assetExt: string;
  naturalWidth: number;
  naturalHeight: number;
}

export interface TaskItem extends BaseItem {
  type: "task";
  text: string;
  done: boolean;
  dueDate: number | null;
}

export interface LinkItem extends BaseItem {
  type: "link";
  url: string;
  label: string;
}

export interface FrameItem extends BaseItem {
  type: "frame";
  title: string;
  color: string;
}

export type Item =
  | TextItem
  | NoteItem
  | ImageItem
  | TaskItem
  | LinkItem
  | FrameItem;

export interface Stroke {
  id: string;
  points: number[]; // flat [x, y, pressure, x, y, pressure, ...]
  color: string;
  size: number;
  thinning: number;
  z: number;
  createdAt: number;
}

export type AnchorSide = "top" | "right" | "bottom" | "left" | "center";

export interface Connector {
  id: string;
  fromId: string;
  fromAnchor: AnchorSide;
  toId: string;
  toAnchor: AnchorSide;
  label: string | null;
  color: string;
}

export type ProjectStatus = "active" | "on-hold" | "done" | "archived";

export interface ProjectMeta {
  id: string;
  name: string;
  color: string;
  icon: string;
  status: ProjectStatus;
  dueDate: number | null;
  widgetFace: "thumbnail" | "progress" | "next-task" | "note";
  sortOrder: number;
  thumbPath: string | null;
  createdAt: number;
  updatedAt: number;
}

export type NewProjectMeta = Pick<ProjectMeta, "name" | "color" | "icon">;
