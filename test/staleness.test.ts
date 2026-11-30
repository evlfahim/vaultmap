import { describe, it, expect } from "vitest";
import path from "node:path";
import { scanVault } from "../src/core/scanner.js";
import { buildGraph } from "../src/core/graph.js";
import { computeStaleness } from "../src/core/staleness.js";

const vault = path.resolve(__dirname, "fixtures/vault");

describe("staleness", () => {
  it("flags notes older than threshold", async () => {
    const scan = await scanVault(vault);
    const graph = buildGraph(scan);
    const now = Date.now();
    const res = computeStaleness(scan, graph, { thresholdDays: 0, now });
    expect(res.staleNotes.length).toBe(scan.notes.length);
    const resBig = computeStaleness(scan, graph, { thresholdDays: 36500, now });
    expect(resBig.staleNotes.length).toBe(0);
  });

  it("reports missing links from dead links", async () => {
    const scan = await scanVault(vault);
    const graph = buildGraph(scan);
    const res = computeStaleness(scan, graph, { thresholdDays: 30, now: Date.now() });
    expect(res.missingLinks.length).toBe(graph.deadLinks.length);
    expect(res.missingLinks.some(l => l.target === "nonexistent")).toBe(true);
  });

  it("sorts stale notes by age desc", async () => {
    const scan = await scanVault(vault);
    const graph = buildGraph(scan);
    const res = computeStaleness(scan, graph, { thresholdDays: 0, now: Date.now() });
    for (let i = 1; i < res.staleNotes.length; i++) {
      expect(res.staleNotes[i - 1].ageDays).toBeGreaterThanOrEqual(res.staleNotes[i].ageDays);
    }
  });
});
