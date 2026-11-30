import { describe, it, expect } from "vitest";
import path from "node:path";
import { scanVault } from "../src/core/scanner.js";
import { buildGraph } from "../src/core/graph.js";
import { clusterNotes } from "../src/core/cluster.js";
import { computeStaleness } from "../src/core/staleness.js";
import { buildSuggestions } from "../src/core/tidy.js";
import { buildReport, reportToJson, reportToMarkdown } from "../src/core/report.js";

const vault = path.resolve(__dirname, "fixtures/vault");

async function setup() {
  const scan = await scanVault(vault);
  const graph = buildGraph(scan);
  const clusters = clusterNotes(scan);
  const staleness = computeStaleness(scan, graph, { thresholdDays: 0, now: Date.now() });
  const suggestions = buildSuggestions(scan, graph, clusters, staleness);
  return { scan, graph, clusters, staleness, suggestions };
}

describe("report generator", () => {
  it("builds a report with correct summary counts", async () => {
    const { scan, graph, clusters, staleness, suggestions } = await setup();
    const report = buildReport(scan, graph, clusters, staleness, suggestions, { now: Date.now() });
    expect(report.summary.notes).toBe(5);
    expect(report.summary.clusters).toBe(clusters.length);
    expect(report.summary.orphans).toBe(1);
    expect(report.summary.deadLinks).toBe(1);
    expect(report.summary.staleNotes).toBe(staleness.staleNotes.length);
    expect(report.summary.suggestions).toBe(suggestions.length);
    expect(report.orphans).toContain("orphan.md");
    expect(report.deadLinks[0]).toMatchObject({ from: "beta.md", target: "nonexistent" });
  });

  it("serializes to JSON and Markdown", async () => {
    const { scan, graph, clusters, staleness, suggestions } = await setup();
    const report = buildReport(scan, graph, clusters, staleness, suggestions, { now: Date.now() });
    const json = reportToJson(report);
    const parsed = JSON.parse(json);
    expect(parsed.summary.notes).toBe(5);
    const md = reportToMarkdown(report);
    expect(md).toContain("# VaultMap Report");
    expect(md).toContain("## Summary");
    expect(md).toContain("## Clusters");
    expect(md).toContain("## Orphans");
    expect(md).toContain("## Dead links");
    expect(md).toContain("## Stale notes");
    expect(md).toContain("## Suggestions");
    expect(md).toContain("orphan.md");
  });
});
