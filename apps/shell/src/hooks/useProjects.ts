import { useCallback, useEffect, useState } from "react";
import type { Platform, ProjectMeta } from "@pms/core";

export function useProjects(platform: Platform | null) {
  const [projects, setProjects] = useState<ProjectMeta[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!platform) return;
    setProjects(await platform.projectIndex.list());
    setLoading(false);
  }, [platform]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = useCallback(
    async (name: string, color: string) => {
      if (!platform) return;
      await platform.projectIndex.create({ name, color, icon: "" });
      await refresh();
    },
    [platform, refresh],
  );

  const rename = useCallback(
    async (id: string, name: string) => {
      if (!platform) return;
      await platform.projectIndex.update(id, { name });
      await refresh();
    },
    [platform, refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      if (!platform) return;
      await platform.projectIndex.remove(id);
      await Promise.all([platform.docStore.deleteDoc(id), platform.assetStore.deleteProjectAssets(id)]);
      await refresh();
    },
    [platform, refresh],
  );

  const reorder = useCallback(
    async (orderedIds: string[]) => {
      if (!platform) return;
      setProjects((prev) => {
        const byId = new Map(prev.map((p) => [p.id, p]));
        return orderedIds.map((id) => byId.get(id)!).filter(Boolean);
      });
      await platform.projectIndex.reorder(orderedIds);
    },
    [platform],
  );

  return { projects, loading, create, rename, remove, reorder, refresh };
}
