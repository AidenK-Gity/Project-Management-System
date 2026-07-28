import { useState } from "react";
import { PersistedProjectDoc, type Platform, type ProjectMeta } from "@pms/core";
import { useTodayTasks } from "../hooks/useTodayTasks";

const LAST_OPENED_KEY = "lastOpenedProjectId";

export function DockPanel({
  platform,
  projects,
  onExpand,
  onOpenProject,
}: {
  platform: Platform;
  projects: ProjectMeta[];
  onExpand: () => void;
  onOpenProject: (id: string) => void;
}) {
  const [capture, setCapture] = useState("");
  const [sending, setSending] = useState(false);
  const dueTasks = useTodayTasks(platform, projects);

  async function submitCapture() {
    const text = capture.trim();
    if (!text || projects.length === 0) return;
    setSending(true);
    try {
      const targetId = (await platform.settings.get<string>(LAST_OPENED_KEY)) ?? projects[0]!.id;
      const target = projects.find((p) => p.id === targetId) ?? projects[0]!;
      const persisted = await PersistedProjectDoc.load(platform.docStore, target.id);
      const count = persisted.projectDoc.listItems().length;
      persisted.projectDoc.addItem({
        type: "note",
        x: 40 + (count % 6) * 24,
        y: 40 + (count % 6) * 24,
        w: 200,
        h: 160,
        rotation: 0,
        z: persisted.projectDoc.nextZ(),
        locked: false,
        text,
        color: "#fde68a",
      });
      await persisted.destroy();
      setCapture("");
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "var(--pms-bg)",
      }}
    >
      <div
        data-tauri-drag-region
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 12px",
          borderBottom: "1px solid var(--pms-border)",
          cursor: "default",
        }}
      >
        <span style={{ fontWeight: 600, fontSize: 13 }}>Projects</span>
        <button onClick={onExpand} title="Expand" style={{ border: "none", background: "transparent", cursor: "pointer", fontSize: 14 }}>
          ⤢
        </button>
      </div>

      <div style={{ padding: 12, borderBottom: "1px solid var(--pms-border)" }}>
        <textarea
          value={capture}
          onChange={(e) => setCapture(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void submitCapture();
            }
          }}
          placeholder={projects.length === 0 ? "Create a project first…" : "Quick capture — Enter to drop a note in your last project"}
          disabled={projects.length === 0 || sending}
          rows={3}
          style={{
            width: "100%",
            resize: "none",
            border: "1px solid var(--pms-border)",
            borderRadius: 8,
            padding: 8,
            font: "inherit",
            fontSize: 13,
          }}
        />
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "8px 12px" }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--pms-text-muted)", textTransform: "uppercase", margin: "6px 0" }}>
          Today
        </div>
        {dueTasks.length === 0 && <div style={{ fontSize: 12, color: "var(--pms-text-muted)" }}>No open tasks.</div>}
        {dueTasks.map(({ task, projectId, projectName, projectColor }) => (
          <button
            key={task.id}
            onClick={() => onOpenProject(projectId)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              width: "100%",
              textAlign: "left",
              padding: "6px 4px",
              border: "none",
              background: "transparent",
              cursor: "pointer",
              borderRadius: 6,
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: projectColor, flexShrink: 0 }} />
            <span style={{ fontSize: 13, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {task.text || "(untitled task)"}
            </span>
            <span style={{ fontSize: 10, color: "var(--pms-text-muted)" }}>{projectName}</span>
          </button>
        ))}

        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--pms-text-muted)", textTransform: "uppercase", margin: "14px 0 6px" }}>
          Projects
        </div>
        {projects.map((p) => (
          <button
            key={p.id}
            onClick={() => onOpenProject(p.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              width: "100%",
              textAlign: "left",
              padding: "6px 4px",
              border: "none",
              background: "transparent",
              cursor: "pointer",
              borderRadius: 6,
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: p.color, flexShrink: 0 }} />
            <span style={{ fontSize: 13 }}>{p.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
