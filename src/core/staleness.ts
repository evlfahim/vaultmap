import type { ScanResult } from "./scanner.js";
import type { GraphResult } from "./graph.js";

export interface StaleNote {
  id: string;
  title: string;
  ageDays: number;
  mtimeMs: number;
}

export interface MissingLink {
  from: string;
  target: string;
  type: string;
}

export interface StalenessResult {
  thresholdDays: number;
  now: number;
  staleNotes: StaleNote[];
  missingLinks: MissingLink[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Flag notes whose mtime is older than thresholdDays, and links pointing to
 * missing notes (dead links). `now` is injectable for deterministic tests.
 */
export function computeStaleness(
  scan: ScanResult,
  graph: GraphResult,
  opts: { thresholdDays?: number; now?: number } = {}
): StalenessResult {
  const thresholdDays = opts.thresholdDays ?? 30;
  const now = opts.now ?? Date.now();
  const staleNotes: StaleNote[] = scan.notes
    .map(n => ({ id: n.id, title: n.title, mtimeMs: n.mtimeMs, ageDays: (now - n.mtimeMs) / DAY_MS }))
    .filter(n => n.ageDays > thresholdDays)
    .sort((a, b) => b.ageDays - a.ageDays);
  const missingLinks: MissingLink[] = graph.deadLinks.map(d => ({ from: d.from, target: d.target, type: d.type }));
  return { thresholdDays, now, staleNotes, missingLinks };
}
