import { useRef, useState } from "react";
import type { ProjectMeta } from "@pms/core";

export interface ProjectWidgetProps {
  project: ProjectMeta;
  onOpen: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  draggable?: boolean;
  onDragStart?: (id: string) => void;
  onDragOver?: (id: string) => void;
  onDrop?: (id: string) => void;
}

const STATUS_LABEL: Record<ProjectMeta["status"], string> = {
  active: "Active",
  "on-hold": "On hold",
  done: "Done",
  archived: "Archived",
};

export function ProjectWidget({
  project,
  onOpen,
  onRename,
  onDelete,
  draggable,
  onDragStart,
  onDragOver,
  onDrop,
}: ProjectWidgetProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(project.name);
  const inputRef = useRef<HTMLInputElement>(null);

  function commitRename() {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed && trimmed !== project.name) onRename(project.id, trimmed);
    else setDraft(project.name);
  }

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={draggable && !editing}
      onDragStart={() => onDragStart?.(project.id)}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver?.(project.id);
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDrop?.(project.id);
      }}
      onClick={() => !editing && onOpen(project.id)}
      onKeyDown={(e) => {
        if (!editing && (e.key === "Enter" || e.key === " ")) onOpen(project.id);
      }}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: 220,
        height: 150,
        borderRadius: "var(--pms-radius-lg)",
        background: "var(--pms-surface)",
        boxShadow: "var(--pms-shadow-sm)",
        border: "1px solid var(--pms-border)",
        borderTop: `4px solid ${project.color}`,
        padding: 14,
        cursor: "pointer",
        transition: "box-shadow 120ms ease, transform 120ms ease",
      }}
      className="pms-project-widget"
    >
      <button
        aria-label="Delete project"
        onClick={(e) => {
          e.stopPropagation();
          if (confirm(`Delete "${project.name}"? This cannot be undone.`)) onDelete(project.id);
        }}
        style={{
          position: "absolute",
          top: 8,
          right: 8,
          width: 22,
          height: 22,
          borderRadius: "50%",
          border: "none",
          background: "transparent",
          color: "var(--pms-text-muted)",
          cursor: "pointer",
          fontSize: 14,
          lineHeight: 1,
        }}
      >
        ×
      </button>

      <div>
        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") {
                setDraft(project.name);
                setEditing(false);
              }
            }}
            style={{
              font: "inherit",
              fontWeight: 600,
              fontSize: 15,
              width: "100%",
              border: "1px solid var(--pms-accent)",
              borderRadius: 4,
              padding: "2px 4px",
            }}
          />
        ) : (
          <div
            onDoubleClick={(e) => {
              e.stopPropagation();
              setEditing(true);
            }}
            style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.3, paddingRight: 16 }}
          >
            {project.name}
          </div>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: 0.4,
            color: "var(--pms-text-muted)",
          }}
        >
          {STATUS_LABEL[project.status]}
        </span>
        {project.dueDate && (
          <span style={{ fontSize: 11, color: "var(--pms-text-muted)" }}>
            {new Date(project.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          </span>
        )}
      </div>
    </div>
  );
}
