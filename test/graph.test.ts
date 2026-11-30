import { describe, it, expect } from "vitest";
import path from "node:path";
import { scanVault } from "../src/core/scanner.js";
import { buildGraph } from "../src/core/graph.js";

const vault = path.resolve(__dirname, "fixtures/vault");

describe("buildGraph", () => {
  it("computes inbound/outbound counts", async () => {
    const g = buildGraph(await scanVault(vault));
    const alpha = g.nodes.find(n => n.id === "alpha.md")!;
    expect(alpha.outbound).toBe(4); // beta, gamma, delta, beta embed
    expect(alpha.inbound).toBe(2); // beta + gamma
    const beta = g.nodes.find(n => n.id === "beta.md")!;
    expect(beta.inbound).toBe(2); // alpha wikilink + embed
    expect(beta.outbound).toBe(2); // alpha + nonexistent
  });

  it("detects orphans (no inbound/outbound)", async () => {
    const g = buildGraph(await scanVault(vault));
    expect(g.orphans.sort()).toEqual(["orphan.md"]);
  });

  it("detects dead links", async () => {
    const g = buildGraph(await scanVault(vault));
    expect(g.deadLinks).toHaveLength(1);
    expect(g.deadLinks[0]).toMatchObject({ from: "beta.md", target: "nonexistent" });
  });
});
