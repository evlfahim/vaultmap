import type { ScanResult } from "./scanner.js";
import type { GraphResult } from "./graph.js";
import type { Cluster } from "./cluster.js";
import type { StalenessResult } from "./staleness.js";

export type SuggestionKind = "link-orphan" | "fix-dead-link" | "archive-stale";

export interface Suggestion {
  id: string;
  kind: SuggestionKind;
  title: string;
  detail: string;
  score: number;
  noteId?: string; // primary note affected
  target?: string; // hub note id or missing target
  action:
    | { type: "link-orphan"; orphanId: string; hubId: string }
    | { type: "create-missing-note"; target: string; from: string }
    | { type: "archive-stale"; noteId: string };
}

const KIND_SCORE: Record<SuggestionKind, number> = {
  "fix-dead-link": 30,
  "link-orphan": 20,
  "archive-stale": 10,
};

function folderOf(id: string): string {
  const idx = id.lastIndexOf("/");
  return idx === -1 ? "" : id.slice(0, idx);
}

/**
 * Build ranked one-click tidy suggestions from scan/graph/cluster/staleness.
 * Ranking: dead links > orphans > stale, ties broken by detail (age / hub strength).
 */
export function buildSuggestions(
  scan: ScanResult,
  graph: GraphResult,
  clusters: Cluster[],
  staleness: StalenessResult,
  opts: { now?: number } = {}
): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const noteById = new Map(scan.notes.map(n => [n.id, n]));
  const nodeById = new Map(graph.nodes.map(n => [n.id, n]));

  // hub = highest inbound note (tie-break: highest outbound, then id)
  const hubs = [...graph.nodes].sort((a, b) => b.inbound - a.inbound || b.outbound - a.outbound || a.id.localeCompare(b.id));
  const globalHub = hubs[0];

  // 1. dead links -> create missing note
  for (const d of graph.deadLinks) {
    suggestions.push({
      id: `fix-dead-link:${d.from}:${d.target}`,
      kind: "fix-dead-link",
      title: `Create missing note "${d.target}"`,
      detail: `${d.from} links to missing "${d.target}" (${d.type})`,
      score: KIND_SCORE["fix-dead-link"],
      noteId: d.from,
      target: d.target,
      action: { type: "create-missing-note", target: d.target, from: d.from },
    });
  }

  // 2. orphans -> link to hub (same folder preferred, else global hub)
  for (const orphanId of graph.orphans) {
    const orphan = noteById.get(orphanId);
    if (!orphan) continue;
    const orphanFolder = folderOf(orphanId);
    const sameFolder = hubs.find(n => n.id !== orphanId && folderOf(n.id) === orphanFolder);
    const hub = sameFolder ?? (globalHub && globalHub.id !== orphanId ? globalHub : undefined);
    if (!hub) continue;
    suggestions.push({
      id: `link-orphan:${orphanId}`,
      kind: "link-orphan",
      title: `Link orphan "${orphan.title}" to "${hub.id}"`,
      detail: `Orphan note with no inbound/outbound links; hub has ${hub.inbound} inbound`,
      score: KIND_SCORE["link-orphan"] + Math.min(hub.inbound, 5),
      noteId: orphanId,
      target: hub.id,
      action: { type: "link-orphan", orphanId, hubId: hub.id },
    });
  }

  // 3. stale notes -> archive
  for (const s of staleness.staleNotes) {
    suggestions.push({
      id: `archive-stale:${s.id}`,
      kind: "archive-stale",
      title: `Archive stale note "${s.title}"`,
      detail: `Untouched for ${Math.round(s.ageDays)} days (threshold ${staleness.thresholdDays}d)`,
      score: KIND_SCORE["archive-stale"] + Math.min(Math.floor(s.ageDays / 30), 5),
      noteId: s.id,
      action: { type: "archive-stale", noteId: s.id },
    });
  }

  suggestions.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return suggestions;
}
