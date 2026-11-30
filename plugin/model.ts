import type { VaultMapReport } from "../src/core/report.js";

export interface PluginViewModel {
  title: string;
  summaryLines: string[];
  suggestions: Array<{ id: string; kind: string; title: string; detail: string; score: number }>;
  orphans: string[];
  deadLinks: Array<{ from: string; target: string }>;
  staleNotes: Array<{ id: string; title: string; ageDays: number }>;
}

/** Framework-free view model for the sidebar, built from a core report. */
export function buildViewModel(report: VaultMapReport): PluginViewModel {
  const s = report.summary;
  return {
    title: "VaultMap",
    summaryLines: [
      `Notes: ${s.notes}`,
      `Edges: ${s.edges}`,
      `Clusters: ${s.clusters}`,
      `Orphans: ${s.orphans}`,
      `Dead links: ${s.deadLinks}`,
      `Stale: ${s.staleNotes}`,
      `Suggestions: ${s.suggestions}`,
    ],
    suggestions: report.suggestions.map(s => ({ id: s.id, kind: s.kind, title: s.title, detail: s.detail, score: s.score })),
    orphans: [...report.orphans],
    deadLinks: report.deadLinks.map(d => ({ from: d.from, target: d.target })),
    staleNotes: report.staleNotes.map(n => ({ id: n.id, title: n.title, ageDays: n.ageDays })),
  };
}
