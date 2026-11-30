import type { ScanResult } from "./scanner.js";
import type { GraphResult } from "./graph.js";
import type { Cluster } from "./cluster.js";
import type { StalenessResult } from "./staleness.js";
import type { Suggestion } from "./tidy.js";

export interface VaultMapReport {
  generatedAt: string;
  vaultPath: string;
  summary: {
    notes: number;
    edges: number;
    clusters: number;
    orphans: number;
    deadLinks: number;
    staleNotes: number;
    suggestions: number;
  };
  clusters: Array<{ id: string; label: string; size: number; noteIds: string[] }>;
  orphans: string[];
  deadLinks: Array<{ from: string; target: string; type: string }>;
  staleNotes: Array<{ id: string; title: string; ageDays: number }>;
  suggestions: Array<{ id: string; kind: string; title: string; detail: string; score: number }>;
}

export function buildReport(
  scan: ScanResult,
  graph: GraphResult,
  clusters: Cluster[],
  staleness: StalenessResult,
  suggestions: Suggestion[],
  opts: { now?: number } = {}
): VaultMapReport {
  const now = opts.now ?? Date.now();
  return {
    generatedAt: new Date(now).toISOString(),
    vaultPath: scan.vaultPath,
    summary: {
      notes: scan.notes.length,
      edges: scan.edges.length,
      clusters: clusters.length,
      orphans: graph.orphans.length,
      deadLinks: graph.deadLinks.length,
      staleNotes: staleness.staleNotes.length,
      suggestions: suggestions.length,
    },
    clusters: clusters.map(c => ({ id: c.id, label: c.label, size: c.size, noteIds: [...c.noteIds] })),
    orphans: [...graph.orphans],
    deadLinks: graph.deadLinks.map(d => ({ from: d.from, target: d.target, type: d.type })),
    staleNotes: staleness.staleNotes.map(s => ({ id: s.id, title: s.title, ageDays: Math.round(s.ageDays * 10) / 10 })),
    suggestions: suggestions.map(s => ({ id: s.id, kind: s.kind, title: s.title, detail: s.detail, score: s.score })),
  };
}

export function reportToJson(report: VaultMapReport): string {
  return JSON.stringify(report, null, 2);
}

export function reportToMarkdown(report: VaultMapReport): string {
  const lines: string[] = [];
  lines.push("# VaultMap Report");
  lines.push("");
  lines.push(`- Vault: \`${report.vaultPath}\``);
  lines.push(`- Generated: ${report.generatedAt}`);
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push(`- Notes: ${report.summary.notes}`);
  lines.push(`- Edges: ${report.summary.edges}`);
  lines.push(`- Clusters: ${report.summary.clusters}`);
  lines.push(`- Orphans: ${report.summary.orphans}`);
  lines.push(`- Dead links: ${report.summary.deadLinks}`);
  lines.push(`- Stale notes: ${report.summary.staleNotes}`);
  lines.push(`- Suggestions: ${report.summary.suggestions}`);
  lines.push("");
  lines.push("## Clusters");
  lines.push("");
  if (report.clusters.length === 0) lines.push("_No clusters._");
  for (const c of report.clusters) {
    lines.push(`### ${c.label} (${c.size})`);
    for (const id of c.noteIds) lines.push(`- ${id}`);
  }
  lines.push("");
  lines.push("## Orphans");
  lines.push("");
  if (report.orphans.length === 0) lines.push("_None._");
  for (const id of report.orphans) lines.push(`- ${id}`);
  lines.push("");
  lines.push("## Dead links");
  lines.push("");
  if (report.deadLinks.length === 0) lines.push("_None._");
  for (const d of report.deadLinks) lines.push(`- \`${d.from}\` -> \`${d.target}\` (${d.type})`);
  lines.push("");
  lines.push("## Stale notes");
  lines.push("");
  if (report.staleNotes.length === 0) lines.push("_None._");
  for (const s of report.staleNotes) lines.push(`- ${s.id} — ${s.ageDays} days (${s.title})`);
  lines.push("");
  lines.push("## Suggestions");
  lines.push("");
  if (report.suggestions.length === 0) lines.push("_None._");
  for (const s of report.suggestions) {
    lines.push(`- [${s.kind}] ${s.title} — ${s.detail} (score ${s.score})`);
  }
  lines.push("");
  return lines.join("\n");
}
