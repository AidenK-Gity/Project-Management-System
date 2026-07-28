import { createBrowserPlatform } from "./browser";
import type { Platform } from "./types";

export * from "./types";
export { createBrowserPlatform } from "./browser";
export { createTauriPlatform } from "./tauri";

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

let platformPromise: Promise<Platform> | null = null;

/** Lazily picks the right implementation. TauriPlatform is imported dynamically
 *  so a browser-only dev session never pulls in @tauri-apps/* code paths. */
export function getPlatform(): Promise<Platform> {
  if (!platformPromise) {
    platformPromise = isTauri()
      ? import("./tauri").then((m) => m.createTauriPlatform())
      : Promise.resolve(createBrowserPlatform());
  }
  return platformPromise;
}
