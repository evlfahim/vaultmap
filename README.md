# VaultMap

A local-first vault map that clusters notes, surfaces orphans and stale links, and turns the graph into one-click tidy actions instead of a passive picture.

![VaultMap desktop screenshot](docs/screenshots/desktop.png)

![VaultMap mobile screenshot](docs/screenshots/mobile.png)

No accounts, no network — pure local files.

## Why VaultMap?

| Tool | What it does | Where it falls short |
| --- | --- | --- |
| Obsidian graph view | Shows the link graph | Passive — no actions, no orphans/staleness, no tidy suggestions |
| Dataview-style trackers | Query notes with data | Data-heavy, no structure analysis |
| notesmd-cli | Terminal CRUD for notes | No structure analysis at all |
| Spaced-repetition plugins | Review-focused | Not structure-focused |
| **VaultMap** | Clusters notes, finds orphans/dead links/stale notes, suggests one-click tidies | — |

## Features

- Scans a vault folder and builds a link graph (wikilinks, markdown links, embeds)
- Clusters notes by folder/tag using connected components
- Detects orphans (no inbound/outbound links), dead links (pointing at missing notes), and stale notes (untouched past a threshold)
- One-click tidy suggestions: link an orphan to a cluster hub, create a missing note for a dead link, archive a stale note
- Exports a report as JSON or Markdown
- Local web UI + CLI + Obsidian plugin wrapper, all sharing one framework-free core (`vaultmap-core`)

## Requirements

- Node.js 18+ (developed on Node 22)

## Install

```sh
npm install
npm run build
```

## Web UI

```sh
npm run web
```

Then open http://localhost:4173 and enter the absolute path of your vault folder. The UI shows summary cards, a cluster grid, ranked tidy actions (with one-click Apply buttons), and orphans / dead links / stale panels.

- `GET /api/report?vault=<path>&thresholdDays=<n>` — full analysis
- `POST /api/apply` — body `{ vaultPath, suggestion }` — applies one tidy action
- `GET /api/health` — health check

Set `PORT` to change the port (default 4173).

## CLI

```sh
npm run cli -- scan <vault>            # Markdown report (default)
npm run cli -- scan <vault> --json     # JSON report
npm run cli -- scan <vault> --threshold 14
```

Or after `npm install` / global link, the `vaultmap` bin is available:

```sh
vaultmap scan <vault> [--json] [--threshold N]
```

## Obsidian plugin

The plugin wrapper lives in `plugin/` and calls the same core as the web UI and CLI.

Build:

```sh
npm run plugin:build
```

This bundles `plugin/main.ts` into `plugin/main.js` and copies `manifest.json`, `styles.css` and `main.js` into `dist/plugin/`.

Install:

1. Copy `dist/plugin/` (or `plugin/main.js`, `plugin/manifest.json`, `plugin/styles.css`) into your vault's `.obsidian/plugins/vaultmap/` folder.
2. In Obsidian, enable **VaultMap** under Settings → Community plugins.
3. Use the ribbon icon or the command palette ("VaultMap: Open vault map") to open the sidebar view, which shows the summary, ranked suggestions, orphans, dead links and stale notes for the current vault.

## Tests

```sh
npm test            # vitest suite (fixture vault in test/fixtures/vault)
npm run typecheck   # tsc --noEmit
npm run bundle      # bundle vaultmap-core to dist/vaultmap-core.js
```

## Project layout

- `src/core/` — framework-free core: scanner, graph, cluster, staleness, tidy, report, apply, analyze
- `src/cli/` — CLI entry
- `src/server/` — local web server + static UI
- `plugin/` — Obsidian plugin wrapper
- `test/` — vitest tests + fixture vault

## License

MIT
