import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { Item, Platform, ProjectDoc } from "@pms/core";
import type { CanvasTool } from "../types";
import { ImageContent } from "./ImageContent";

const MIN_W = 60;
const MIN_H = 32;
type Corner = "nw" | "ne" | "sw" | "se";

export interface ItemViewProps {
  item: Item;
  selected: boolean;
  editing: boolean;
  scale: number;
  tool: CanvasTool;
  doc: ProjectDoc;
  platform: Platform;
  projectId: string;
  onSelect: (id: string, additive: boolean) => void;
  onStartEditing: (id: string) => void;
}

export function ItemView({ item, selected, editing, scale, tool, doc, platform, projectId, onSelect, onStartEditing }: ItemViewProps) {
  const dragState = useRef<{ startX: number; startY: number; itemX: number; itemY: number } | null>(null);
  const resizeState = useRef<{ startX: number; startY: number; rect: { x: number; y: number; w: number; h: number }; corner: Corner } | null>(null);

  const interactive = tool === "select";

  function handlePointerDown(e: ReactPointerEvent) {
    if (!interactive || item.locked) return;
    e.stopPropagation();
    if (!selected || e.shiftKey) onSelect(item.id, e.shiftKey);
    dragState.current = { startX: e.clientX, startY: e.clientY, itemX: item.x, itemY: item.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handleDoubleClick() {
    if (!interactive || item.locked || item.type === "image") return;
    onStartEditing(item.id);
  }

  function handlePointerMove(e: ReactPointerEvent) {
    if (!dragState.current) return;
    const dx = (e.clientX - dragState.current.startX) / scale;
    const dy = (e.clientY - dragState.current.startY) / scale;
    doc.updateItem(item.id, { x: dragState.current.itemX + dx, y: dragState.current.itemY + dy });
  }

  function handlePointerUp(e: ReactPointerEvent) {
    dragState.current = null;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
  }

  function handleResizeDown(corner: Corner) {
    return (e: ReactPointerEvent) => {
      e.stopPropagation();
      resizeState.current = { startX: e.clientX, startY: e.clientY, rect: { x: item.x, y: item.y, w: item.w, h: item.h }, corner };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
  }

  function handleResizeMove(e: ReactPointerEvent) {
    if (!resizeState.current) return;
    const { startX, startY, rect, corner } = resizeState.current;
    const dx = (e.clientX - startX) / scale;
    const dy = (e.clientY - startY) / scale;
    let { x, y, w, h } = rect;
    if (corner.includes("e")) w = Math.max(MIN_W, rect.w + dx);
    if (corner.includes("s")) h = Math.max(MIN_H, rect.h + dy);
    if (corner.includes("w")) {
      w = Math.max(MIN_W, rect.w - dx);
      x = rect.x + (rect.w - w);
    }
    if (corner.includes("n")) {
      h = Math.max(MIN_H, rect.h - dy);
      y = rect.y + (rect.h - h);
    }
    doc.updateItem(item.id, { x, y, w, h });
  }

  function handleResizeUp(e: ReactPointerEvent) {
    resizeState.current = null;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
  }

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      style={{
        position: "absolute",
        left: item.x,
        top: item.y,
        width: item.w,
        height: item.h,
        transform: item.rotation ? `rotate(${item.rotation}rad)` : undefined,
        transformOrigin: "center",
        pointerEvents: interactive ? "auto" : "none",
        cursor: interactive && !item.locked ? "grab" : "default",
        outline: selected ? "2px solid var(--pms-accent, #4f46e5)" : "none",
        outlineOffset: 2,
        borderRadius: item.type === "note" ? 6 : item.type === "frame" ? 8 : 4,
        boxShadow: item.type === "note" || item.type === "image" ? "var(--pms-shadow-sm, 0 1px 2px rgba(0,0,0,.15))" : undefined,
      }}
    >
      <ItemContent item={item} doc={doc} platform={platform} projectId={projectId} editing={editing} />

      {selected && interactive && !item.locked && (
        <>
          {(["nw", "ne", "sw", "se"] as Corner[]).map((corner) => (
            <div
              key={corner}
              onPointerDown={handleResizeDown(corner)}
              onPointerMove={handleResizeMove}
              onPointerUp={handleResizeUp}
              onPointerCancel={handleResizeUp}
              style={{
                position: "absolute",
                width: 10,
                height: 10,
                background: "var(--pms-accent, #4f46e5)",
                border: "1.5px solid white",
                borderRadius: "50%",
                top: corner.includes("n") ? -5 : undefined,
                bottom: corner.includes("s") ? -5 : undefined,
                left: corner.includes("w") ? -5 : undefined,
                right: corner.includes("e") ? -5 : undefined,
                cursor: `${corner}-resize`,
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}

function ItemContent({
  item,
  doc,
  platform,
  projectId,
  editing,
}: {
  item: Item;
  doc: ProjectDoc;
  platform: Platform;
  projectId: string;
  editing: boolean;
}) {
  const editable = editing;

  switch (item.type) {
    case "text":
      return (
        <EditableText
          value={item.text}
          editable={editable}
          onCommit={(text) => doc.updateItem(item.id, { text })}
          style={{ fontSize: item.fontSize, color: item.color, background: "transparent", padding: 4 }}
        />
      );
    case "note":
      return (
        <EditableText
          value={item.text}
          editable={editable}
          onCommit={(text) => doc.updateItem(item.id, { text })}
          style={{ fontSize: 14, color: "#1c1e21", background: item.color, padding: 10, height: "100%", boxSizing: "border-box" }}
        />
      );
    case "image":
      return <ImageContent item={item} platform={platform} projectId={projectId} />;
    case "task":
      return (
        <div style={{ display: "flex", alignItems: "center", gap: 8, height: "100%", padding: "0 10px", background: "var(--pms-surface)" }}>
          <input
            type="checkbox"
            checked={item.done}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={() => doc.updateItem(item.id, { done: !item.done })}
          />
          <EditableText
            value={item.text}
            editable={editable}
            onCommit={(text) => doc.updateItem(item.id, { text })}
            style={{
              fontSize: 14,
              flex: 1,
              textDecoration: item.done ? "line-through" : "none",
              color: item.done ? "var(--pms-text-muted)" : "var(--pms-text)",
            }}
          />
        </div>
      );
    case "link":
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            height: "100%",
            padding: "6px 10px",
            background: "var(--pms-surface)",
            gap: 2,
          }}
        >
          <EditableText
            value={item.label}
            editable={editable}
            onCommit={(label) => doc.updateItem(item.id, { label })}
            style={{ fontSize: 13, fontWeight: 600 }}
          />
          <EditableText
            value={item.url}
            editable={editable}
            onCommit={(url) => doc.updateItem(item.id, { url })}
            style={{ fontSize: 11, color: "var(--pms-accent, #4f46e5)" }}
          />
        </div>
      );
    case "frame":
      return (
        <div style={{ width: "100%", height: "100%", border: `2px solid ${item.color}`, borderRadius: 8, boxSizing: "border-box" }}>
          <EditableText
            value={item.title}
            editable={editable}
            onCommit={(title) => doc.updateItem(item.id, { title })}
            style={{
              fontSize: 12,
              fontWeight: 600,
              display: "inline-block",
              background: item.color,
              color: "white",
              padding: "2px 8px",
              borderRadius: "0 0 6px 0",
            }}
          />
        </div>
      );
  }
}

function EditableText({
  value,
  editable,
  onCommit,
  style,
}: {
  value: string;
  editable: boolean;
  onCommit: (text: string) => void;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const focused = useRef(false);

  // A contentEditable element must own its own text node — reflecting React
  // state back into its children on every keystroke fights the browser's
  // native caret handling (each re-render replaces the text node, which
  // resets the caret to the start, so typed characters land in reverse).
  // So this only ever writes the DOM imperatively, and only when `value`
  // changed for a reason other than the user's own typing here (e.g. a
  // remote Yjs update while unfocused).
  useEffect(() => {
    if (!ref.current || focused.current) return;
    if (ref.current.textContent !== value) ref.current.textContent = value;
  }, [value]);

  // Entering edit mode (e.g. a freshly-created item, or a double-click)
  // should be immediately typable — focus it and put the caret at the end.
  useEffect(() => {
    if (!editable || !ref.current || focused.current) return;
    const el = ref.current;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [editable]);

  return (
    <div
      ref={ref}
      contentEditable={editable}
      suppressContentEditableWarning
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={(e) => {
        focused.current = false;
        onCommit(e.currentTarget.textContent ?? "");
      }}
      onPointerDown={(e) => editable && e.stopPropagation()}
      style={{
        width: "100%",
        outline: "none",
        cursor: editable ? "text" : "inherit",
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        ...style,
      }}
    >
      {value}
    </div>
  );
}
