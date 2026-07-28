import { useEffect } from "react";
import type { Platform, ProjectDoc } from "@pms/core";
import { CanvasProvider } from "./context";
import { useCanvasController } from "./useCanvasController";
import { GridBackground } from "./layers/GridBackground";
import { InkLayer } from "./layers/InkLayer";
import { LiveInkLayer } from "./layers/LiveInkLayer";
import { ConnectorLayer } from "./layers/ConnectorLayer";
import { ItemLayer } from "./layers/ItemLayer";
import { Toolbar } from "./layers/Toolbar";

export interface CanvasProps {
  doc: ProjectDoc;
  platform: Platform;
  projectId: string;
}

export function Canvas({ doc, platform, projectId }: CanvasProps) {
  const controller = useCanvasController(doc, platform);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isEditableTarget = !!target && (target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA");

      if (e.key === "Escape") {
        // Escape should exit text-edit mode even while the contentEditable
        // node itself has focus — blur it explicitly, since browsers don't
        // do that natively for contentEditable.
        if (isEditableTarget) target!.blur();
        controller.clearSelection();
        controller.setTool("select");
        return;
      }

      if (isEditableTarget) return;

      if ((e.key === "Delete" || e.key === "Backspace") && controller.selectedIds.size > 0) {
        e.preventDefault();
        controller.deleteSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) doc.redo();
        else doc.undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        doc.redo();
      } else if (e.key === "v") controller.setTool("select");
      else if (e.key === "p") controller.setTool("pen");
      else if (e.key === "e") controller.setTool("eraser");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [controller, doc]);

  return (
    <CanvasProvider value={{ doc, platform }}>
      <div
        ref={controller.rootRef}
        onWheel={(e) => {
          const rect = controller.rootRef.current!.getBoundingClientRect();
          controller.onWheel(e, rect);
        }}
        onPointerDown={controller.handlePointerDown}
        onPointerMove={controller.handlePointerMove}
        onPointerUp={controller.handlePointerUp}
        onPointerCancel={controller.handlePointerUp}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={(e) => {
          const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith("image/"));
          if (!file) return;
          e.preventDefault();
          const point = controller.toCanvasPoint(e.clientX, e.clientY);
          void controller.insertImageFile(file, point, projectId);
        }}
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          touchAction: "none",
          background: "var(--pms-bg)",
          cursor: controller.tool === "pan" || controller.isPanning ? (controller.isPanning ? "grabbing" : "grab") : controller.tool === "select" ? "default" : "crosshair",
        }}
      >
        <GridBackground viewport={controller.viewport} />
        <InkLayer strokes={controller.strokes} viewport={controller.viewport} />
        <ConnectorLayer
          connectors={controller.connectors}
          items={controller.items}
          pendingConnector={controller.pendingConnector}
          viewport={controller.viewport}
        />
        <ItemLayer
          items={controller.items}
          selectedIds={controller.selectedIds}
          editingId={controller.editingId}
          viewport={controller.viewport}
          tool={controller.tool}
          doc={doc}
          platform={platform}
          projectId={projectId}
          onSelect={controller.select}
          onStartEditing={controller.startEditing}
        />
        <LiveInkLayer stroke={controller.inProgressStroke} viewport={controller.viewport} />

        <Toolbar controller={controller} projectId={projectId} onUndo={() => doc.undo()} onRedo={() => doc.redo()} />
      </div>
    </CanvasProvider>
  );
}
