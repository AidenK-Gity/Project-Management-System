import { useEffect, useState } from "react";
import { PersistedProjectDoc, type Platform } from "@pms/core";

/** Loads (and flushes-on-unmount) the persisted Yjs doc for one project. */
export function useProjectDoc(platform: Platform | null, projectId: string | null) {
  const [persisted, setPersisted] = useState<PersistedProjectDoc | null>(null);

  useEffect(() => {
    if (!platform || !projectId) {
      setPersisted(null);
      return;
    }
    let cancelled = false;
    let loaded: PersistedProjectDoc | null = null;
    setPersisted(null);
    PersistedProjectDoc.load(platform.docStore, projectId).then((p) => {
      if (cancelled) {
        void p.destroy();
        return;
      }
      loaded = p;
      setPersisted(p);
    });

    // Saves are debounced (see PersistedProjectDoc), so an edit followed
    // immediately by closing the window/tab can otherwise lose up to that
    // debounce window of changes. Flushing on pagehide/visibilitychange is
    // best-effort — nothing guarantees an async write completes before
    // teardown — but it's the standard mitigation and costs nothing when
    // there's no pending write.
    function flushNow() {
      void loaded?.flush();
    }
    document.addEventListener("visibilitychange", flushNow);
    window.addEventListener("pagehide", flushNow);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", flushNow);
      window.removeEventListener("pagehide", flushNow);
      if (loaded) void loaded.destroy();
    };
  }, [platform, projectId]);

  return persisted;
}
