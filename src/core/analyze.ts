import { scanVault, type ScanResult } from "./scanner.js";
import { VaultMapError } from "./errors.js";
import { buildGraph, type GraphResult } from "./graph.js";
import { clusterNotes, type Cluster } from "./cluster.js";
import { computeStaleness, type StalenessResult } from "./staleness.js";
import { buildSuggestions, type Suggestion } from "./tidy.js";
import { buildReport, type VaultMapReport } from "./report.js";

export interface Analysis {
  scan: ScanResult;
  graph: GraphResult;
  clusters: Cluster[];
  staleness: StalenessResult;
  suggestions: Suggestion[];
  report: VaultMapReport;
}

export interface AnalyzeOptions {
  thresholdDays?: number;
  now?: number;
}

/** Run the full VaultMap pipeline over a vault folder. */
export async function analyzeVault(vaultPath: string, opts: AnalyzeOptions = {}): Promise<Analysis> {
  if (opts.thresholdDays !== undefined && (!Number.isFinite(opts.thresholdDays) || opts.thresholdDays < 0)) {
    throw new VaultMapError("BAD_THRESHOLD", `Invalid thresholdDays: ${opts.thresholdDays}`);
  }
  const scan = await scanVault(vaultPath);
  const graph = buildGraph(scan);
  const clusters = clusterNotes(scan);
  const staleness = computeStaleness(scan, graph, { thresholdDays: opts.thresholdDays, now: opts.now });
  const suggestions = buildSuggestions(scan, graph, clusters, staleness, { now: opts.now });
  const report = buildReport(scan, graph, clusters, staleness, suggestions, { now: opts.now });
  return { scan, graph, clusters, staleness, suggestions, report };
}
