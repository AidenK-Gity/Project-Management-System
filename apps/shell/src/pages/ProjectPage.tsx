import { Canvas } from "@pms/canvas";
import type { Platform, ProjectMeta } from "@pms/core";
import { useProjectDoc } from "../hooks/useProjectDoc";

export function ProjectPage({
  platform,
  project,
  onBack,
}: {
  platform: Platform;
  project: ProjectMeta;
  onBack: () => void;
}) {
  const persisted = useProjectDoc(platform, project.id);

  return (
    <div style={{ position: "relative", height: "100%", width: "100%" }}>
      <div
        style={{
          position: "absolute",
          top: 14,
          left: 14,
          zIndex: 20,
          display: "flex",
          alignItems: "center",
          gap: 8,
          background: "var(--pms-surface)",
          border: "1px solid var(--pms-border)",
          borderRadius: 10,
          boxShadow: "var(--pms-shadow-sm)",
          padding: "6px 12px",
        }}
      >
        <button
          onClick={onBack}
          style={{ border: "none", background: "transparent", cursor: "pointer", fontSize: 15, color: "var(--pms-text)" }}
        >
          ← Projects
        </button>
        <span style={{ width: 1, height: 16, background: "var(--pms-border)" }} />
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: project.color }} />
        <span style={{ fontWeight: 600, fontSize: 14 }}>{project.name}</span>
      </div>

      {persisted ? (
        <Canvas doc={persisted.projectDoc} platform={platform} projectId={project.id} />
      ) : (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--pms-text-muted)" }}>
          Loading canvas…
        </div>
      )}
    </div>
  );
}
