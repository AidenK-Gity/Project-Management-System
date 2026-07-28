import { useEffect, useState } from "react";
import { getPlatform, type Platform } from "@pms/core";
import { useProjects } from "./hooks/useProjects";
import { useWindowMode } from "./hooks/useWindowMode";
import { BoardPage } from "./pages/BoardPage";
import { ProjectPage } from "./pages/ProjectPage";
import { DockPanel } from "./pages/DockPanel";

const LAST_OPENED_KEY = "lastOpenedProjectId";

type View = { kind: "board" } | { kind: "project"; id: string };

export function App() {
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [view, setView] = useState<View>({ kind: "board" });
  const { mode, toggle, busy } = useWindowMode(platform);
  const { projects, loading, create, rename, remove, reorder } = useProjects(platform);

  useEffect(() => {
    void getPlatform().then(setPlatform);
  }, []);

  function openProject(id: string) {
    setView({ kind: "project", id });
    void platform?.settings.set(LAST_OPENED_KEY, id);
  }

  if (!platform) {
    return <FullscreenNote text="Starting up…" />;
  }

  if (mode === "dock") {
    return (
      <DockPanel
        platform={platform}
        projects={projects}
        onExpand={toggle}
        onOpenProject={(id) => {
          void toggle();
          openProject(id);
        }}
      />
    );
  }

  const project = view.kind === "project" ? projects.find((p) => p.id === view.id) : undefined;

  return (
    <div style={{ position: "relative", height: "100%", width: "100%" }}>
      <button
        onClick={toggle}
        disabled={busy}
        title="Dock to side (Ctrl/Cmd+Shift+D)"
        style={{
          position: "absolute",
          top: 14,
          right: 14,
          zIndex: 30,
          width: 32,
          height: 32,
          borderRadius: 8,
          border: "1px solid var(--pms-border)",
          background: "var(--pms-surface)",
          boxShadow: "var(--pms-shadow-sm)",
          cursor: "pointer",
          fontSize: 14,
        }}
      >
        📌
      </button>

      {view.kind === "board" || !project ? (
        <BoardPage
          projects={projects}
          loading={loading}
          onOpen={openProject}
          onCreate={create}
          onRename={rename}
          onDelete={remove}
          onReorder={reorder}
        />
      ) : (
        <ProjectPage platform={platform} project={project} onBack={() => setView({ kind: "board" })} />
      )}
    </div>
  );
}

function FullscreenNote({ text }: { text: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--pms-text-muted)" }}>
      {text}
    </div>
  );
}
