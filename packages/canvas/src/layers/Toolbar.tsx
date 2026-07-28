import { useRef, type CSSProperties } from "react";
import type { CanvasController } from "../useCanvasController";
import type { CanvasTool } from "../types";

const TOOLS: { tool: CanvasTool; label: string; hint: string }[] = [
  { tool: "select", label: "⇱", hint: "Select / move (V)" },
  { tool: "pan", label: "✋", hint: "Pan (Space)" },
  { tool: "text", label: "T", hint: "Text box" },
  { tool: "note", label: "▤", hint: "Sticky note" },
  { tool: "image", label: "🖼", hint: "Image" },
  { tool: "pen", label: "✎", hint: "Draw" },
  { tool: "eraser", label: "⌫", hint: "Erase" },
  { tool: "connector", label: "↗", hint: "Connector" },
  { tool: "frame", label: "▢", hint: "Frame" },
];

const STROKE_COLORS = ["#1c1e21", "#dc2626", "#059669", "#2563eb", "#d97706"];

export function Toolbar({
  controller,
  projectId,
  onUndo,
  onRedo,
}: {
  controller: CanvasController;
  projectId: string;
  onUndo: () => void;
  onRedo: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function centerOfViewport() {
    const rect = controller.rootRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return controller.toCanvasPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  function handleToolClick(tool: CanvasTool) {
    if (tool === "image") {
      fileInputRef.current?.click();
      return;
    }
    controller.setTool(tool);
  }

  return (
    <div
      style={{
        position: "absolute",
        top: 16,
        left: "50%",
        transform: "translateX(-50%)",
        display: "flex",
        alignItems: "center",
        gap: 4,
        background: "var(--pms-surface)",
        border: "1px solid var(--pms-border)",
        borderRadius: 12,
        boxShadow: "var(--pms-shadow-md)",
        padding: 6,
        zIndex: 10,
      }}
    >
      {TOOLS.map(({ tool, label, hint }) => (
        <button
          key={tool}
          title={hint}
          onClick={() => handleToolClick(tool)}
          style={{
            width: 34,
            height: 34,
            borderRadius: 8,
            border: "none",
            background: controller.tool === tool ? "var(--pms-accent)" : "transparent",
            color: controller.tool === tool ? "white" : "var(--pms-text)",
            fontSize: 16,
            cursor: "pointer",
          }}
        >
          {label}
        </button>
      ))}

      <div style={{ width: 1, alignSelf: "stretch", background: "var(--pms-border)", margin: "0 4px" }} />

      {controller.tool === "pen" && (
        <div style={{ display: "flex", gap: 4, alignItems: "center", paddingRight: 4 }}>
          {STROKE_COLORS.map((c) => (
            <button
              key={c}
              onClick={() => controller.setStrokeColor(c)}
              aria-label={`stroke color ${c}`}
              style={{
                width: 18,
                height: 18,
                borderRadius: "50%",
                background: c,
                border: controller.strokeColor === c ? "2px solid var(--pms-text)" : "2px solid transparent",
                cursor: "pointer",
              }}
            />
          ))}
          <input
            type="range"
            min={1}
            max={20}
            value={controller.strokeSize}
            onChange={(e) => controller.setStrokeSize(Number(e.target.value))}
            style={{ width: 60 }}
          />
        </div>
      )}

      <button title="Undo" onClick={onUndo} style={iconBtn}>
        ↶
      </button>
      <button title="Redo" onClick={onRedo} style={iconBtn}>
        ↷
      </button>
      <button
        title="Delete selected"
        onClick={() => controller.deleteSelected()}
        disabled={controller.selectedIds.size === 0}
        style={{ ...iconBtn, opacity: controller.selectedIds.size === 0 ? 0.35 : 1 }}
      >
        🗑
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          await controller.insertImageFile(file, centerOfViewport(), projectId);
        }}
      />
    </div>
  );
}

const iconBtn: CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 8,
  border: "none",
  background: "transparent",
  color: "var(--pms-text)",
  fontSize: 16,
  cursor: "pointer",
};
