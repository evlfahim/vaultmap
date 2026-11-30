import type { ScanResult } from "./scanner.js";

export interface Cluster {
  id: string;
  label: string;
  noteIds: string[];
  size: number;
}

function folderOf(id: string): string {
  const idx = id.lastIndexOf("/");
  return idx === -1 ? "root" : id.slice(0, idx);
}

/**
 * Group notes into clusters via connected components over resolved edges.
 * Each component is labelled by its dominant folder (tie-break: smallest note id).
 */
export function clusterNotes(scan: ScanResult): Cluster[] {
  const ids = scan.notes.map(n => n.id);
  const idSet = new Set(ids);
  const adj = new Map<string, Set<string>>();
  for (const id of ids) adj.set(id, new Set());
  for (const e of scan.edges) {
    if (!e.resolved) continue;
    if (!idSet.has(e.from) || !idSet.has(e.to)) continue;
    if (e.from === e.to) continue;
    adj.get(e.from)!.add(e.to);
    adj.get(e.to)!.add(e.from);
  }

  const seen = new Set<string>();
  const components: string[][] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const comp: string[] = [];
    const stack = [id];
    seen.add(id);
    while (stack.length) {
      const cur = stack.pop()!;
      comp.push(cur);
      for (const nb of adj.get(cur)!) {
        if (!seen.has(nb)) { seen.add(nb); stack.push(nb); }
      }
    }
    components.push(comp.sort());
  }

  const noteById = new Map(scan.notes.map(n => [n.id, n]));
  const clusters: Cluster[] = components.map(comp => {
    const folderCount = new Map<string, number>();
    for (const id of comp) {
      const f = folderOf(id);
      folderCount.set(f, (folderCount.get(f) ?? 0) + 1);
    }
    let best = "";
    let bestCount = -1;
    for (const [f, c] of folderCount) {
      if (c > bestCount || (c === bestCount && f < best)) { best = f; bestCount = c; }
    }
    return { id: best, label: best, noteIds: comp, size: comp.length };
  });

  // make labels (and ids) unique per component: same-folder clusters get a #N suffix
  const seenLabels = new Map<string, number>();
  for (const c of clusters) {
    const n = seenLabels.get(c.label) ?? 0;
    seenLabels.set(c.label, n + 1);
    if (n > 0) {
      c.label = `${c.label}#${n + 1}`;
      c.id = c.label;
    }
  }

  clusters.sort((a, b) => b.size - a.size || a.label.localeCompare(b.label));
  return clusters;
}
