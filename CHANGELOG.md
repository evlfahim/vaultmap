# Changelog

## 0.1.0

Initial release.

- Core scanner: reads a vault folder and parses wikilinks, markdown links and embeds into notes and edges
- Graph builder: inbound/outbound counts, orphan detection, dead-link detection
- Clustering: groups notes by folder/tag via connected components, with unique per-component labels
- Staleness: flags notes not modified past a threshold
- Tidy suggestions engine: ranked one-click actions (link orphan to hub, create missing note for dead link, archive stale note)
- Report generator: JSON + Markdown export of clusters, orphans, stale notes and suggestions
- Local web UI served by a tiny local server (summary cards, cluster grid, ranked actions with one-click Apply, orphans/dead links/stale panels)
- CLI: `vaultmap scan <vault>` prints a Markdown or JSON report plus suggestions
- Obsidian plugin wrapper sharing the same framework-free core
- Friendly error handling: clean CLI errors, 400/404 responses with friendly bodies, graceful EADDRINUSE handling
