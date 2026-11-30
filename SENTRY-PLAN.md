# VaultMap

> A local-first vault map that clusters notes, surfaces orphans and stale links, and turns the graph into one-click tidy actions instead of a passive picture.

Task: VaultMap: local-first vault map that clusters notes, finds orphans/stale links and suggests one-click tidies; better than graph views by turning structure into actions and later an Obsidian plugin #obsidian #web _(idea from Jarvis)_

## Why it is better than what exists
- Obsidian graph view (passive, no actions)
- Dataview-style trackers (data-heavy, no structure)
- notesmd-cli (terminal CRUD, no structure analysis)
- Spaced-repetition plugins (review-focused, not structure-focused)

## Features
- Scan a vault folder and build a link graph (wikilinks, markdown links, embeds)
- Cluster notes by folder/tag/topic using simple community detection
- Detect orphans (no inbound/outbound links), dead links, and stale notes (untouched past threshold)
- One-click tidy suggestions: link orphans to a cluster hub, fix dead links, archive stale notes
- Local-first: pure local files, no accounts, no network
- Web UI (local server) plus Obsidian plugin wrapper sharing one core
- Export report as JSON/Markdown for review

## Stack
TypeScript + Node (core library, vitest tests) + plain web UI served by a tiny local server (no paid services)

## Becoming a plugin
Core logic lives in a framework-free TypeScript package (vaultmap-core) with no Obsidian imports; the Obsidian plugin is a thin wrapper that calls the same core and renders a sidebar/ribbon view, so the web UI and plugin share one engine

## Steps
- [x] 1. Scaffold project: npm init, install typescript, vitest, esbuild; add tsconfig and a src/core folder
- [x] 2. Write core scanner: read vault folder, parse wikilinks/markdown links/embeds, produce notes and edges (test with fixture vault)
- [x] 3. Add graph builder: inbound/outbound counts, orphan detection, dead-link detection (test with fixture)
- [x] 4. Add clustering: group notes by folder/tag with simple label-propagation or connected-components (test with fixture)
- [x] 5. Add staleness: flag notes not modified past threshold and links pointing to missing notes (test with fixture)
- [x] 6. Add tidy suggestions engine: ranked one-click actions (link orphan to hub, fix dead link, archive stale) (test with fixture)
- [x] 7. Add report generator: JSON + Markdown export of clusters, orphans, stale, suggestions (test with fixture)
- [x] 8. Build local web UI: serve core results, render cluster map and action list, one-click apply actions via local server (test with fixture vault)
- [x] 9. Add CLI: vaultmap scan <vault> prints report and suggestions (test with fixture)
- [x] 10. Write Obsidian plugin wrapper: package vaultmap-core, add manifest.json and main.ts that calls core and renders sidebar (test with fixture vault)
- [x] 11. Add end-to-end test: fixture vault -> scan -> report -> suggestions, assert counts
- [x] 12. Write README: how to run web UI, CLI, and how to build/install the Obsidian plugin
- [ ] 13. Fix `npm run bundle` by adding --platform=node (and node builtins) to the esbuild invocation
- [ ] 14. Add friendly error handling: clean message + exit code for CLI on missing vault, 400/404 with friendly body for /api/report, and a graceful EADDRINUSE message on listen
- [ ] 15. Validate the /api/apply suggestion body and return a clear 400 for malformed actions
- [ ] 16. Make cluster labels unique per component (e.g. folder + index/id) so same-folder clusters are distinguishable
