import type { ScanResult, Edge } from "./scanner.js";

export interface GraphNode {
  id: string;
  title: string;
  inbound: number;
  outbound: number;
  isOrphan: boolean;
}

export interface DeadLink {
  from: string;
  target: string;
  type: Edge["type"];
}

export interface GraphResult {
  nodes: GraphNode[];
  edges: Edge[];
  orphans: string[]; // note ids
  deadLinks: DeadLink[];
}

export function buildGraph(scan: ScanResult): GraphResult {
  const inbound = new Map<string, number>();
  const outbound = new Map<string, number>();
  for (const e of scan.edges) {
    outbound.set(e.from, (outbound.get(e.from) ?? 0) + 1);
    if (e.resolved) inbound.set(e.to, (inbound.get(e.to) ?? 0) + 1);
  }
  const nodes: GraphNode[] = scan.notes.map(n => {
    const inb = inbound.get(n.id) ?? 0;
    const out = outbound.get(n.id) ?? 0;
    return { id: n.id, title: n.title, inbound: inb, outbound: out, isOrphan: inb === 0 && out === 0 };
  });
  const orphans = nodes.filter(n => n.isOrphan).map(n => n.id);
  const deadLinks: DeadLink[] = scan.edges
    .filter(e => !e.resolved)
    .map(e => ({ from: e.from, target: e.to, type: e.type }));
  return { nodes, edges: scan.edges, orphans, deadLinks };
}
