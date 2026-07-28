# Project Management System

A cross-platform app for managing projects as **widgets** on a home board. Tap a widget to expand it into a free-floating canvas — a notepad you can fill with text boxes, images, sticky notes, tasks, links, and freehand drawing, all positioned wherever you drag them, with arrows to connect them together.

On desktop the window can also be pinned into a narrow, always-on-top **dock mode** — a sticky note on the side of your screen — for quick capture and a glance at what's due, without opening the full app.

## Features

- **Widget board** — create, rename, reorder, and delete projects; each shows its status and due date
- **Free-floating canvas** per project — pan/zoom, and place:
  - Text boxes and sticky notes (double-click to edit)
  - Images (drag-and-drop or the toolbar picker)
  - Tasks with due dates and a checkbox
  - Links, and frames for grouping regions
  - Freehand ink (pressure-sensitive, palm-rejection-aware)
  - Connectors between items that follow them as they're dragged
- **Undo/redo** — full history per project via CRDT (Yjs)
- **Dock mode** — frameless, always-on-top, edge-snapped window, toggled by a titlebar button or `Ctrl/Cmd+Shift+D`; shows a quick-capture box and a cross-project "Today" task list
- **Local-first** — every project persists on-device; the data model is sync-ready for a future multi-device backend, but nothing leaves your machine today

## Tech stack

- [Tauri v2](https://v2.tauri.app/) — one Rust/webview shell targeting Windows, macOS, and (later) iOS/Android
- React 19 + TypeScript, Vite
- [Yjs](https://docs.yjs.dev/) — CRDT document per project, giving undo/redo for free
- SQLite (via `tauri-plugin-sql`) for the project index, IndexedDB as the equivalent in plain-browser dev mode
- [perfect-freehand](https://github.com/steveruizok/perfect-freehand) for ink rendering

## Repo structure

```
apps/
  shell/                 Tauri app: window/dock-mode logic, routing, the React entry point
    src-tauri/            Rust side — plugins, capabilities, window config
packages/
  core/                  Domain model (Yjs doc, item/stroke/connector types),
                          the platform adapter (Tauri vs. browser), persistence
  canvas/                The canvas engine: viewport, drag/resize, ink, connectors
  ui/                    Widget board and project card components
```

`core` and `canvas` never import Tauri APIs directly — everything goes through a `Platform` interface with two implementations (`TauriPlatform`, `BrowserPlatform`). That's what lets the whole UI run in a plain browser tab during development.

## Getting started

**Prerequisites:**
- [Node.js](https://nodejs.org/) 20+ and [pnpm](https://pnpm.io/) 10 (`corepack enable` will pick up the pinned version)
- [Rust](https://www.rust-lang.org/tools/install) — only needed to run/build the actual desktop app, not for browser-mode development
- Platform build tools per [Tauri's prerequisites guide](https://v2.tauri.app/start/prerequisites/) (on Windows: the MSVC toolchain and WebView2, usually already present)

```bash
pnpm install
```

### Run in a browser (fastest loop, no Rust needed)

```bash
pnpm dev
```

Opens at `http://localhost:1420`. This runs against `BrowserPlatform` (IndexedDB-backed), so it's a fully working copy of the app — just without native window control, which no-ops harmlessly.

### Run as the native desktop app

```bash
pnpm tauri dev
```

Builds and launches the real Tauri window, with SQLite persistence and working dock-mode window controls.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Vite dev server (browser mode) |
| `pnpm tauri dev` | Native app in dev mode |
| `pnpm tauri build` | Production installer (MSI/NSIS on Windows) |
| `pnpm -r typecheck` | Typecheck every package |
| `pnpm -r test` | Unit tests (Vitest) for `core`, `canvas`, `ui` |
| `pnpm test:e2e` | Playwright end-to-end suite, run against the browser build |

## Testing

- **Unit tests** live next to the code in `packages/*/src/**/__tests__`, covering the Yjs document model, undo/redo, doc persistence/compaction, and canvas geometry (coordinate transforms, hit-testing, connector anchors).
- **End-to-end tests** (`apps/shell/e2e`) drive the real UI with Playwright: creating a project, adding a text box/note, drawing a stroke, dragging an item, undo/redo, persistence across a reload, and the dock-mode toggle.

CI (`.github/workflows/ci.yml`) runs typecheck + unit + e2e on every push, and builds the Windows installer on `windows-latest`.

## Status

Working end-to-end on the browser-mode build and verified against a native Tauri launch. Not yet done:
- Rotation handles on canvas items
- Frames don't yet drag their contents as a group
- macOS and mobile (iOS/Android) shells aren't scaffolded — the platform-adapter architecture is what should make that additive rather than a rewrite
- No multi-device sync yet (the Yjs model is designed for it, but it's local-only for now)
