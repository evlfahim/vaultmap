import { describe, it, expect } from "vitest";
import path from "node:path";
import { scanVault } from "../src/core/scanner.js";
import { buildGraph } from "../src/core/graph.js";
import { clusterNotes } from "../src/core/cluster.js";
import { computeStaleness } from "../src/core/staleness.js";
import { buildSuggestions } from "../src/core/tidy.js";

const vault = path.resolve(__dirname, "fixtures/vault");

async function setup(thresholdDays = 0) {
  const scan = await scanVault(vault);
  const graph = buildGraph(scan);
  const clusters = clusterNotes(scan);
  const staleness = computeStaleness(scan, graph, { thresholdDays, now: Date.now() });
  const suggestions = buildSuggestions(scan, graph, clusters, staleness);
  return { scan, graph, clusters, staleness, suggestions };
}

describe("tidy suggestions", () => {
  it("produces dead-link, orphan and stale suggestions", async () => {
    const { suggestions } = await setup(0);
    const kinds = new Set(suggestions.map(s => s.kind));
    expect(kinds.has("fix-dead-link")).toBe(true);
    expect(kinds.has("link-orphan")).toBe(true);
    expect(kinds.has("archive-stale")).toBe(true);
  });

  it("ranks dead links above orphans above stale", async () => {
    const { suggestions } = await setup(0);
    for (let i = 1; i < suggestions.length; i++) {
      expect(suggestions[i - 1].score).toBeGreaterThanOrEqual(suggestions[i].score);
    }
    const dead = suggestions.find(s => s.kind === "fix-dead-link");
    const stale = suggestions.find(s => s.kind === "archive-stale");
    expect(dead!.score).toBeGreaterThan(stale!.score);
  });

  it("links orphan to a hub and targets the missing note", async () => {
    const { suggestions, graph } = await setup(0);
    const orphanSug = suggestions.find(s => s.kind === "link-orphan");
    expect(orphanSug).toBeDefined();
    expect(orphanSug!.noteId).toBe("orphan.md");
    expect(orphanSug!.target).toBeTruthy();
    expect(graph.nodes.some(n => n.id === orphanSug!.target)).toBe(true);
    const dead = suggestions.find(s => s.kind === "fix-dead-link");
    expect(dead!.target).toBe("nonexistent");
    expect(dead!.action).toMatchObject({ type: "create-missing-note", target: "nonexistent" });
  });
});
