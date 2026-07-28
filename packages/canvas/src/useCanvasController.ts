import { useCallback, useMemo, useRef, useState } from "react";
import type { AnchorSide, Item, Platform, ProjectDoc } from "@pms/core";
import { anchorPoint, hitTestItems, screenToCanvas, type Point } from "./geometry";
import { useDocSync } from "./useDocSync";
import { useViewport } from "./useViewport";
import type { CanvasTool, InProgressStroke, PendingConnector } from "./types";

const ANCHOR_SIDES: Exclude<AnchorSide, "center">[] = ["top", "right", "bottom", "left"];
const ERASE_RADIUS = 14;

function nearestAnchorSide(item: Item, point: Point): AnchorSide {
  let best: AnchorSide = "center";
  let bestDist = Infinity;
  for (const side of ANCHOR_SIDES) {
    const p = anchorPoint(item, side);
    const dist = Math.hypot(p.x - point.x, p.y - point.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = side;
    }
  }
  return best;
}

export function useCanvasController(doc: ProjectDoc, platform: Platform) {
  useDocSync(doc);
  const { viewport, setViewport, onWheel, resetView } = useViewport();
  const rootRef = useRef<HTMLDivElement>(null);

  const [tool, setToolState] = useState<CanvasTool>("select");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [strokeColor, setStrokeColor] = useState("#1c1e21");
  const [strokeSize, setStrokeSize] = useState(4);
  const [inProgressStroke, setInProgressStroke] = useState<InProgressStroke | null>(null);
  const [pendingConnector, setPendingConnector] = useState<PendingConnector | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  const items = doc.listItems();
  const strokes = doc.listStrokes();
  const connectors = doc.listConnectors();

  const toCanvasPoint = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return screenToCanvas(viewport, { x: clientX - rect.left, y: clientY - rect.top });
    },
    [viewport],
  );

  const setTool = useCallback((t: CanvasTool) => {
    setToolState(t);
    setPendingConnector(null);
  }, []);

  const select = useCallback((id: string | null, additive = false) => {
    // A plain (re-)selection always exits text-edit mode — editing is only
    // ever entered explicitly via double-click, never implied by selection,
    // so that a single click+drag on an already-selected text item moves it
    // instead of being swallowed by the contentEditable node.
    setEditingId(null);
    setSelectedIds((prev) => {
      if (id === null) return new Set();
      const next = additive ? new Set(prev) : new Set<string>();
      if (additive && prev.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setEditingId(null);
    setSelectedIds(new Set());
  }, []);

  const startEditing = useCallback((id: string) => {
    setSelectedIds(new Set([id]));
    setEditingId(id);
  }, []);

  const stopEditing = useCallback(() => setEditingId(null), []);

  const deleteSelected = useCallback(() => {
    for (const id of selectedIds) doc.removeItem(id);
    clearSelection();
  }, [doc, selectedIds, clearSelection]);

  const createItemAt = useCallback(
    (type: Exclude<Item["type"], "image">, point: Point) => {
      const z = doc.nextZ();
      const base = { x: point.x, y: point.y, rotation: 0, z, locked: false };
      let item: Item;
      switch (type) {
        case "text":
          item = doc.addItem({ ...base, type: "text", w: 220, h: 48, text: "", fontSize: 16, color: "#1c1e21" });
          break;
        case "note":
          item = doc.addItem({ ...base, type: "note", w: 200, h: 160, text: "", color: "#fde68a" });
          break;
        case "task":
          item = doc.addItem({ ...base, type: "task", w: 240, h: 44, text: "", done: false, dueDate: null });
          break;
        case "link":
          item = doc.addItem({ ...base, type: "link", w: 240, h: 44, url: "", label: "New link" });
          break;
        case "frame":
          item = doc.addItem({ ...base, type: "frame", w: 400, h: 300, title: "Frame", color: "#94a3b8" });
          break;
      }
      setSelectedIds(new Set([item.id]));
      setEditingId(type === "frame" ? null : item.id);
      setToolState("select");
      return item;
    },
    [doc],
  );

  const insertImageFile = useCallback(
    async (file: File, point: Point, projectId: string) => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const ext = (file.name.split(".").pop() || "png").toLowerCase();
      const { hash } = await platform.assetStore.saveAsset(projectId, bytes, ext);
      const dims = await readImageDimensions(bytes, file.type);
      const maxDim = 360;
      const scale = Math.min(1, maxDim / Math.max(dims.width, dims.height));
      const z = doc.nextZ();
      const item = doc.addItem({
        type: "image",
        x: point.x - (dims.width * scale) / 2,
        y: point.y - (dims.height * scale) / 2,
        w: dims.width * scale,
        h: dims.height * scale,
        rotation: 0,
        z,
        locked: false,
        assetHash: hash,
        assetExt: ext,
        naturalWidth: dims.width,
        naturalHeight: dims.height,
      });
      setSelectedIds(new Set([item.id]));
      setToolState("select");
      return item;
    },
    [doc, platform],
  );

  const eraseAt = useCallback(
    (point: Point) => {
      const hit = hitTestItems(point, items);
      if (hit) {
        doc.removeItem(hit.id);
        return;
      }
      for (const stroke of strokes) {
        for (let i = 0; i < stroke.points.length; i += 3) {
          const dx = stroke.points[i]! - point.x;
          const dy = stroke.points[i + 1]! - point.y;
          if (Math.hypot(dx, dy) < ERASE_RADIUS) {
            doc.removeStroke(stroke.id);
            break;
          }
        }
      }
    },
    [doc, items, strokes],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      const point = toCanvasPoint(e.clientX, e.clientY);
      const targetIsRoot = e.target === e.currentTarget;

      // Every gesture below is a canvas-surface gesture, not a UI gesture —
      // gate all of them on targetIsRoot. Without this, clicking a toolbar
      // button (a descendant, so its own pointerdown bubbles up here first)
      // would start a pan/stroke/erase and call setPointerCapture() on the
      // root; per the Pointer Events spec that also retargets the button's
      // *click* event to the capturing element, so the button's onClick
      // would silently never fire and the toolbar would appear dead.
      if (!targetIsRoot) return;

      if (tool === "pan" || (tool === "select" && e.button === 1)) {
        setIsPanning(true);
        panStart.current = { x: e.clientX, y: e.clientY, vx: viewport.x, vy: viewport.y };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        return;
      }

      if (tool === "select") {
        if (!e.shiftKey) clearSelection();
        return;
      }

      if (["text", "note", "task", "link", "frame"].includes(tool)) {
        createItemAt(tool as Exclude<Item["type"], "image">, point);
        return;
      }

      if (tool === "pen") {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setInProgressStroke({ points: [point.x, point.y, e.pressure || 0.5], color: strokeColor, size: strokeSize, thinning: 0.5 });
        return;
      }

      if (tool === "eraser") {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        eraseAt(point);
        return;
      }

      if (tool === "connector") {
        const hit = hitTestItems(point, items);
        if (hit) {
          setPendingConnector({ fromId: hit.id, fromAnchor: nearestAnchorSide(hit, point), cursor: point });
        }
        return;
      }
    },
    [tool, viewport, toCanvasPoint, clearSelection, createItemAt, strokeColor, strokeSize, eraseAt, items],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (isPanning && panStart.current) {
        const dx = e.clientX - panStart.current.x;
        const dy = e.clientY - panStart.current.y;
        setViewport((v) => ({ ...v, x: panStart.current!.vx + dx, y: panStart.current!.vy + dy }));
        return;
      }

      const point = toCanvasPoint(e.clientX, e.clientY);

      if (tool === "pen" && inProgressStroke) {
        setInProgressStroke((s) => (s ? { ...s, points: [...s.points, point.x, point.y, e.pressure || 0.5] } : s));
        return;
      }

      if (tool === "eraser" && e.buttons === 1) {
        eraseAt(point);
        return;
      }

      if (tool === "connector" && pendingConnector) {
        setPendingConnector((p) => (p ? { ...p, cursor: point } : p));
      }
    },
    [isPanning, tool, inProgressStroke, pendingConnector, toCanvasPoint, eraseAt, setViewport],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (isPanning) {
        setIsPanning(false);
        panStart.current = null;
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        return;
      }

      if (tool === "pen" && inProgressStroke) {
        if (inProgressStroke.points.length >= 6) {
          doc.addStroke({ ...inProgressStroke, z: doc.nextZ() });
        }
        setInProgressStroke(null);
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        return;
      }

      if (tool === "eraser") {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        return;
      }

      if (tool === "connector" && pendingConnector) {
        const point = toCanvasPoint(e.clientX, e.clientY);
        const hit = hitTestItems(point, items);
        if (hit && hit.id !== pendingConnector.fromId) {
          doc.addConnector({
            fromId: pendingConnector.fromId,
            fromAnchor: pendingConnector.fromAnchor,
            toId: hit.id,
            toAnchor: nearestAnchorSide(hit, point),
            label: null,
            color: strokeColor,
          });
        }
        setPendingConnector(null);
      }
    },
    [isPanning, tool, inProgressStroke, pendingConnector, doc, toCanvasPoint, items, strokeColor],
  );

  return useMemo(
    () => ({
      viewport,
      setViewport,
      onWheel,
      resetView,
      rootRef,
      toCanvasPoint,
      tool,
      setTool,
      selectedIds,
      select,
      clearSelection,
      editingId,
      startEditing,
      stopEditing,
      deleteSelected,
      createItemAt,
      insertImageFile,
      strokeColor,
      setStrokeColor,
      strokeSize,
      setStrokeSize,
      inProgressStroke,
      pendingConnector,
      items,
      strokes,
      connectors,
      handlePointerDown,
      handlePointerMove,
      handlePointerUp,
      isPanning,
    }),
    [
      viewport,
      setViewport,
      onWheel,
      resetView,
      toCanvasPoint,
      tool,
      setTool,
      selectedIds,
      select,
      clearSelection,
      editingId,
      startEditing,
      stopEditing,
      deleteSelected,
      createItemAt,
      insertImageFile,
      strokeColor,
      strokeSize,
      inProgressStroke,
      pendingConnector,
      items,
      strokes,
      connectors,
      handlePointerDown,
      handlePointerMove,
      handlePointerUp,
      isPanning,
    ],
  );
}

function readImageDimensions(bytes: Uint8Array, mimeType: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const blob = new Blob([bytes as BlobPart], { type: mimeType || "image/png" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth || 300, height: img.naturalHeight || 200 });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: 300, height: 200 });
    };
    img.src = url;
  });
}

export type CanvasController = ReturnType<typeof useCanvasController>;
