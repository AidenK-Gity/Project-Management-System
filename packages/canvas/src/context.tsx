import { createContext, useContext } from "react";
import type { Platform, ProjectDoc } from "@pms/core";

export interface CanvasContextValue {
  doc: ProjectDoc;
  platform: Platform;
}

const CanvasContext = createContext<CanvasContextValue | null>(null);

export const CanvasProvider = CanvasContext.Provider;

export function useCanvasContext(): CanvasContextValue {
  const ctx = useContext(CanvasContext);
  if (!ctx) throw new Error("useCanvasContext must be used within a CanvasProvider");
  return ctx;
}
