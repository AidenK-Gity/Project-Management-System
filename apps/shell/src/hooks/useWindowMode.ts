import { useCallback, useEffect, useRef, useState } from "react";
import type { Platform } from "@pms/core";

export type WindowMode = "full" | "dock";

const DOCK_WIDTH = 340;
const DOCK_HEIGHT = 640;
const DOCK_MARGIN = 16;
const FULL_WIDTH = 1280;
const FULL_HEIGHT = 840;

interface StoredRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Sticky-note "dock" mode: narrow, frameless, always-on-top, snapped to a
 * screen edge. Each mode's geometry is persisted separately so toggling
 * back and forth restores what you last had in that mode, per the plan's
 * dock-mode design.
 */
export function useWindowMode(platform: Platform | null) {
  const [mode, setMode] = useState<WindowMode>("full");
  const [busy, setBusy] = useState(false);

  const enterDock = useCallback(async () => {
    if (!platform) return;
    setBusy(true);
    try {
      const currentPos = await platform.window.getPosition();
      await platform.settings.set<StoredRect>("windowRect:full", { ...currentPos, w: FULL_WIDTH, h: FULL_HEIGHT });

      const saved = await platform.settings.get<StoredRect>("windowRect:dock");
      const workArea = await platform.window.getWorkArea();
      const w = saved?.w ?? DOCK_WIDTH;
      const h = Math.min(saved?.h ?? DOCK_HEIGHT, workArea.height - DOCK_MARGIN * 2);
      const x = saved?.x ?? workArea.x + workArea.width - w - DOCK_MARGIN;
      const y = saved?.y ?? workArea.y + DOCK_MARGIN;

      await platform.window.setDecorations(false);
      await platform.window.setSize(w, h);
      await platform.window.setPosition(x, y);
      await platform.window.setAlwaysOnTop(true);
      await platform.window.setSkipTaskbar(true);
      setMode("dock");
    } finally {
      setBusy(false);
    }
  }, [platform]);

  const enterFull = useCallback(async () => {
    if (!platform) return;
    setBusy(true);
    try {
      const currentPos = await platform.window.getPosition();
      await platform.settings.set<StoredRect>("windowRect:dock", { ...currentPos, w: DOCK_WIDTH, h: DOCK_HEIGHT });

      const saved = await platform.settings.get<StoredRect>("windowRect:full");
      await platform.window.setAlwaysOnTop(false);
      await platform.window.setSkipTaskbar(false);
      await platform.window.setDecorations(true);
      await platform.window.setSize(saved?.w ?? FULL_WIDTH, saved?.h ?? FULL_HEIGHT);
      if (saved) await platform.window.setPosition(saved.x, saved.y);
      setMode("full");
    } finally {
      setBusy(false);
    }
  }, [platform]);

  // enterDock/enterFull are stable across renders (their only dep is
  // `platform`), so reading the *current* mode through a ref — rather than
  // depending on `mode` directly — keeps `toggle` itself stable too. That
  // matters because the hotkey effect below registers its handler once;
  // if `toggle` were recreated on every mode flip, the registered handler
  // would keep closing over the mode from whenever it was (re-)registered
  // and the hotkey would get stuck always doing the same thing.
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  const toggle = useCallback(() => {
    if (busyRef.current) return;
    void (modeRef.current === "full" ? enterDock() : enterFull());
  }, [enterDock, enterFull]);

  // Global hotkey (desktop only — no-op on browser/mobile where the plugin
  // isn't registered). Toggling from anywhere is the point of dock mode.
  useEffect(() => {
    if (!platform || platform.kind !== "tauri") return;
    let unregister: (() => void) | undefined;
    let cancelled = false;
    const shortcut = "CommandOrControl+Shift+D";
    import("@tauri-apps/plugin-global-shortcut").then(async ({ register, unregister: unreg, isRegistered }) => {
      if (cancelled) return;
      if (await isRegistered(shortcut)) await unreg(shortcut);
      await register(shortcut, (event) => {
        if (event.state === "Pressed") toggle();
      });
      unregister = () => void unreg(shortcut);
    });
    return () => {
      cancelled = true;
      unregister?.();
    };
  }, [platform, toggle]);

  return { mode, toggle, busy };
}
