import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { zoomAt, type Point, type Viewport } from "./geometry";

const DEFAULT_VIEWPORT: Viewport = { x: 0, y: 0, scale: 1 };

export interface UseViewportResult {
  viewport: Viewport;
  setViewport: Dispatch<SetStateAction<Viewport>>;
  /** Wire directly to a container's onWheel: plain wheel pans, ctrl/cmd+wheel
   *  (also how trackpad pinch is reported) zooms around the cursor. */
  onWheel: (e: { deltaX: number; deltaY: number; ctrlKey: boolean; metaKey: boolean; clientX: number; clientY: number }, containerRect: DOMRect) => void;
  panBy: (dx: number, dy: number) => void;
  zoomTo: (scale: number, pivot: Point) => void;
  resetView: () => void;
}

export function useViewport(initial: Viewport = DEFAULT_VIEWPORT): UseViewportResult {
  const [viewport, setViewport] = useState<Viewport>(initial);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const onWheel = useCallback(
    (
      e: { deltaX: number; deltaY: number; ctrlKey: boolean; metaKey: boolean; clientX: number; clientY: number },
      containerRect: DOMRect,
    ) => {
      if (e.ctrlKey || e.metaKey) {
        const factor = Math.exp(-e.deltaY * 0.01);
        const pivot = { x: e.clientX - containerRect.left, y: e.clientY - containerRect.top };
        setViewport((v) => zoomAt(v, pivot, factor));
      } else {
        setViewport((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    },
    [],
  );

  const panBy = useCallback((dx: number, dy: number) => {
    setViewport((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  }, []);

  const zoomTo = useCallback((scale: number, pivot: Point) => {
    setViewport((v) => zoomAt(v, pivot, scale / v.scale));
  }, []);

  const resetView = useCallback(() => setViewport(DEFAULT_VIEWPORT), []);

  return { viewport, setViewport, onWheel, panBy, zoomTo, resetView };
}
