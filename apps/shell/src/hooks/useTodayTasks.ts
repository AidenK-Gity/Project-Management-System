import { useEffect, useState } from "react";
import { ProjectDoc, type Platform, type ProjectMeta, type TaskItem } from "@pms/core";
import * as Y from "yjs";

export interface DueTask {
  task: TaskItem;
  projectId: string;
  projectName: string;
  projectColor: string;
}

/**
 * Cross-project "Today" list for dock mode: scans every project's doc for
 * open tasks. Each doc is loaded into a throwaway Y.Doc just to read its
 * task items, then discarded — dock mode never keeps more than one
 * project's doc resident for editing.
 */
export function useTodayTasks(platform: Platform | null, projects: ProjectMeta[]): DueTask[] {
  const [tasks, setTasks] = useState<DueTask[]>([]);

  useEffect(() => {
    if (!platform || projects.length === 0) {
      setTasks([]);
      return;
    }
    let cancelled = false;

    (async () => {
      const results: DueTask[] = [];
      for (const project of projects) {
        const updates = await platform.docStore.loadUpdates(project.id);
        if (updates.length === 0) continue;
        const doc = new ProjectDoc(project.id);
        doc.doc.transact(() => {
          for (const u of updates) Y.applyUpdate(doc.doc, u);
        });
        for (const item of doc.listItems()) {
          if (item.type === "task" && !item.done) {
            results.push({ task: item, projectId: project.id, projectName: project.name, projectColor: project.color });
          }
        }
        doc.destroy();
      }
      results.sort((a, b) => (a.task.dueDate ?? Infinity) - (b.task.dueDate ?? Infinity));
      if (!cancelled) setTasks(results);
    })();

    return () => {
      cancelled = true;
    };
  }, [platform, projects]);

  return tasks;
}
