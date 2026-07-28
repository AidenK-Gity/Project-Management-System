# Project Management System

A cross-platform app for managing projects as **widgets** on a home board. Tap a widget to expand it into a free-floating canvas — a notepad you can fill with text boxes, images, sticky notes, tasks, links, and freehand drawing, all positioned wherever you drag them, with arrows to connect them together.

On desktop the window can also be pinned into a narrow, always-on-top **dock mode** — a sticky note on the side of your screen — for quick capture and a glance at what's due, without opening the full app.

## How to open this project (super simple version)

This is written like you've never coded before. Follow it exactly, one line at a time, and you'll have the app open on your screen.

**First, some words explained:**
- A **terminal** is a black or white box on your computer where you type commands instead of clicking buttons. On Windows it's called "Command Prompt" or "PowerShell." On a Mac it's called "Terminal."
- **Installing** something just means downloading a program and setting it up so your computer knows how to use it.
- A **command** is a line of text you type into the terminal and press Enter to run.

**Step 1: Get the toolbox.**
This project needs two programs installed on your computer before it will work: **Node.js** and **Rust**.
1. Go to [nodejs.org](https://nodejs.org/) and click the big download button. Open the file and click "Next" through the installer.
2. Go to [rust-lang.org/tools/install](https://www.rust-lang.org/tools/install) and follow the instructions there for your computer.

You only have to do this once, ever, on this computer.

**Step 2: Get the project's code.**
If you don't already have the code on your computer, download it from GitHub (the green "Code" button, then "Download ZIP"), and unzip it somewhere you'll remember, like your Desktop.

**Step 3: Open a terminal in the project folder.**
- **Windows:** open the unzipped folder, click in the address bar at the top, type `cmd`, and press Enter.
- **Mac:** right-click the unzipped folder and look for "New Terminal at Folder" (or open Terminal and type `cd ` followed by dragging the folder into the window, then press Enter).

**Step 4: Turn on pnpm.**
Type this and press Enter:
```
corepack enable
```
(This just switches on a tool the project needs. You'll only ever need to do this once.)

**Step 5: Install the project's pieces.**
Type this and press Enter:
```
pnpm install
```
This downloads everything the app needs to run. It might take a minute or two — that's normal. Lots of text will scroll by; just wait until it stops and gives you a new line to type on.

**Step 6: Open the app!**
Type this and press Enter:
```
pnpm dev
```
Wait for it to say something like `Local: http://localhost:1420/`. Now open your web browser (Chrome, Edge, whichever you like) and go to that address:
```
http://localhost:1420
```
The app should appear! You can click "+ New project" to make your first project.

**To stop the app** when you're done, click back in the terminal window and press `Ctrl` and `C` at the same time.

**Next time**, you only need Steps 3 and 6 — everything else stays installed.

> Want the *real* version that opens as its own app window instead of in a browser tab (and remembers your dock-mode sticky-note position)? That needs a couple of extra one-time setup steps for Rust's build tools — see [Getting started](#getting-started) below, then run `pnpm tauri dev` instead of `pnpm dev`.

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
