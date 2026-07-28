export type CanvasTool =
  | "select"
  | "pan"
  | "text"
  | "note"
  | "image"
  | "pen"
  | "eraser"
  | "connector"
  | "frame";

export interface InProgressStroke {
  points: number[]; // flat [x, y, pressure, ...] in canvas space
  color: string;
  size: number;
  thinning: number;
}

export interface PendingConnector {
  fromId: string;
  fromAnchor: import("@pms/core").AnchorSide;
  cursor: { x: number; y: number };
}
