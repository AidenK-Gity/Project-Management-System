import { WidgetBoard } from "@pms/ui";
import type { ProjectMeta } from "@pms/core";

export interface BoardPageProps {
  projects: ProjectMeta[];
  loading: boolean;
  onOpen: (id: string) => void;
  onCreate: (name: string, color: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onReorder: (orderedIds: string[]) => void;
}

export function BoardPage({ projects, loading, onOpen, onCreate, onRename, onDelete, onReorder }: BoardPageProps) {
  if (loading) return <CenteredNote text="Loading projects…" />;

  return <WidgetBoard projects={projects} onOpen={onOpen} onCreate={onCreate} onRename={onRename} onDelete={onDelete} onReorder={onReorder} />;
}

function CenteredNote({ text }: { text: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--pms-text-muted)" }}>
      {text}
    </div>
  );
}
