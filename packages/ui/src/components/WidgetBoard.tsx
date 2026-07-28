import { useState, type CSSProperties } from "react";
import type { ProjectMeta } from "@pms/core";
import { PROJECT_COLORS } from "../tokens";
import { ProjectWidget } from "./ProjectWidget";

export interface WidgetBoardProps {
  projects: ProjectMeta[];
  onOpen: (id: string) => void;
  onCreate: (name: string, color: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onReorder: (orderedIds: string[]) => void;
}

export function WidgetBoard({ projects, onOpen, onCreate, onRename, onDelete, onReorder }: WidgetBoardProps) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  function handleDrop(targetId: string) {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const ids = projects.map((p) => p.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    ids.splice(from, 1);
    ids.splice(to, 0, dragId);
    onReorder(ids);
    setDragId(null);
    setOverId(null);
  }

  return (
    <div
      style={{
        height: "100%",
        overflowY: "auto",
        padding: 28,
        display: "flex",
        flexWrap: "wrap",
        gap: 18,
        alignContent: "flex-start",
      }}
    >
      {projects.map((project) => (
        <div
          key={project.id}
          style={{
            outline: overId === project.id && dragId && dragId !== project.id ? "2px dashed var(--pms-accent)" : "none",
            outlineOffset: 4,
            borderRadius: "var(--pms-radius-lg)",
            opacity: dragId === project.id ? 0.5 : 1,
          }}
        >
          <ProjectWidget
            project={project}
            onOpen={onOpen}
            onRename={onRename}
            onDelete={onDelete}
            draggable
            onDragStart={setDragId}
            onDragOver={setOverId}
            onDrop={handleDrop}
          />
        </div>
      ))}

      <NewProjectTile creating={creating} setCreating={setCreating} onCreate={onCreate} />
    </div>
  );
}

function NewProjectTile({
  creating,
  setCreating,
  onCreate,
}: {
  creating: boolean;
  setCreating: (v: boolean) => void;
  onCreate: (name: string, color: string) => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(PROJECT_COLORS[0]);

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed, color);
    setName("");
    setColor(PROJECT_COLORS[0]);
    setCreating(false);
  }

  if (!creating) {
    return (
      <button
        onClick={() => setCreating(true)}
        aria-label="New project"
        style={{
          width: 220,
          height: 150,
          borderRadius: "var(--pms-radius-lg)",
          border: "2px dashed var(--pms-border)",
          background: "transparent",
          color: "var(--pms-text-muted)",
          fontSize: 32,
          cursor: "pointer",
        }}
      >
        +
      </button>
    );
  }

  return (
    <div
      style={{
        width: 220,
        height: 150,
        borderRadius: "var(--pms-radius-lg)",
        border: "1px solid var(--pms-border)",
        background: "var(--pms-surface)",
        boxShadow: "var(--pms-shadow-sm)",
        padding: 14,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <input
        autoFocus
        placeholder="Project name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") setCreating(false);
        }}
        style={{
          font: "inherit",
          fontWeight: 600,
          fontSize: 15,
          border: "1px solid var(--pms-border)",
          borderRadius: 6,
          padding: "6px 8px",
        }}
      />
      <div style={{ display: "flex", gap: 6 }}>
        {PROJECT_COLORS.map((c) => (
          <button
            key={c}
            aria-label={`color ${c}`}
            onClick={() => setColor(c)}
            style={{
              width: 18,
              height: 18,
              borderRadius: "50%",
              background: c,
              border: c === color ? "2px solid var(--pms-text)" : "2px solid transparent",
              cursor: "pointer",
            }}
          />
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button onClick={() => setCreating(false)} style={ghostButtonStyle}>
          Cancel
        </button>
        <button onClick={submit} style={primaryButtonStyle}>
          Create
        </button>
      </div>
    </div>
  );
}

const ghostButtonStyle: CSSProperties = {
  border: "none",
  background: "transparent",
  color: "var(--pms-text-muted)",
  cursor: "pointer",
  fontSize: 13,
  padding: "4px 8px",
};

const primaryButtonStyle: CSSProperties = {
  border: "none",
  background: "var(--pms-accent)",
  color: "white",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 13,
  padding: "4px 10px",
  fontWeight: 600,
};
