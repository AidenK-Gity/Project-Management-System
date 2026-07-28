import type { Item, Platform, ProjectDoc } from "@pms/core";
import type { Viewport } from "../geometry";
import type { CanvasTool } from "../types";
import { ItemView } from "../items/ItemView";

export function ItemLayer({
  items,
  selectedIds,
  editingId,
  viewport,
  tool,
  doc,
  platform,
  projectId,
  onSelect,
  onStartEditing,
}: {
  items: Item[];
  selectedIds: Set<string>;
  editingId: string | null;
  viewport: Viewport;
  tool: CanvasTool;
  doc: ProjectDoc;
  platform: Platform;
  projectId: string;
  onSelect: (id: string, additive: boolean) => void;
  onStartEditing: (id: string) => void;
}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        transformOrigin: "0 0",
        transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale})`,
        pointerEvents: "none",
      }}
    >
      {items.map((item) => (
        <ItemView
          key={item.id}
          item={item}
          selected={selectedIds.has(item.id)}
          editing={editingId === item.id}
          scale={viewport.scale}
          tool={tool}
          doc={doc}
          platform={platform}
          projectId={projectId}
          onSelect={onSelect}
          onStartEditing={onStartEditing}
        />
      ))}
    </div>
  );
}
