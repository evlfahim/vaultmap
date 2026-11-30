import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeVault } from "../src/core/analyze.js";
import { reportToJson, reportToMarkdown } from "../src/core/report.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.resolve(__dirname, "fixtures/vault");

describe("end-to-end: fixture vault -> scan -> report -> suggestions", () => {
  it("produces the expected counts through the full pipeline", async () => {
    const a = await analyzeVault(FIXTURE, { thresholdDays: 0, now: Date.now() });

    // scan
    expect(a.scan.notes).toHaveLength(5);
    expect(a.scan.edges.length).toBeGreaterThan(0);

    // graph
    expect(a.graph.orphans).toEqual(["orphan.md"]);
    expect(a.graph.deadLinks).toHaveLength(1);
    expect(a.graph.deadLinks[0]).toMatchObject({ from: "beta.md", target: "nonexistent" });

    // clusters
    expect(a.clusters).toHaveLength(2);
    const sizes = a.clusters.map(c => c.size).sort((x, y) => y - x);
    expect(sizes).toEqual([4, 1]);

    // staleness (threshold 0 => every note stale)
    expect(a.staleness.staleNotes).toHaveLength(5);

    // suggestions: 1 dead link + 1 orphan + 5 stale
    expect(a.suggestions).toHaveLength(7);
    const kinds = a.suggestions.map(s => s.kind).sort();
    expect(kinds).toEqual([
      "archive-stale", "archive-stale", "archive-stale", "archive-stale", "archive-stale",
      "fix-dead-link", "link-orphan",
    ]);

    // report summary matches
    expect(a.report.summary).toMatchObject({
      notes: 5,
      clusters: 2,
      orphans: 1,
      deadLinks: 1,
      staleNotes: 5,
      suggestions: 7,
    });
  });

  it("serializes report to JSON and Markdown", async () => {
    const a = await analyzeVault(FIXTURE, { thresholdDays: 0, now: Date.now() });
    const json = JSON.parse(reportToJson(a.report));
    expect(json.summary.notes).toBe(5);
    expect(json.clusters).toHaveLength(2);
    const md = reportToMarkdown(a.report);
    expect(md).toContain("VaultMap");
    expect(md).toContain("orphan");
  });

  it("yields zero stale notes with a huge threshold", async () => {
    const a = await analyzeVault(FIXTURE, { thresholdDays: 36500, now: Date.now() });
    expect(a.staleness.staleNotes).toHaveLength(0);
    expect(a.suggestions.map(s => s.kind).sort()).toEqual(["fix-dead-link", "link-orphan"]);
  });
});
