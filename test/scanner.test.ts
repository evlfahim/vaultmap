import { describe, it, expect } from "vitest";
import path from "node:path";
import { scanVault } from "../src/core/scanner.js";

const vault = path.resolve(__dirname, "fixtures/vault");

describe("scanVault", () => {
  it("finds all markdown notes", async () => {
    const r = await scanVault(vault);
    expect(r.notes.map(n => n.id).sort()).toEqual(["alpha.md","beta.md","delta.md","orphan.md","sub/gamma.md"]);
  });

  it("parses frontmatter tags", async () => {
    const r = await scanVault(vault);
    const alpha = r.notes.find(n => n.id === "alpha.md")!;
    expect(alpha.tags).toEqual(["project","alpha"]);
  });

  it("extracts wikilinks, embeds and markdown links", async () => {
    const r = await scanVault(vault);
    const alpha = r.notes.find(n => n.id === "alpha.md")!;
    const types = alpha.links.map(l => l.type).sort();
    expect(types).toEqual(["embed","markdown","wikilink","wikilink"]);
  });

  it("resolves edges and marks unresolved links", async () => {
    const r = await scanVault(vault);
    const beta = r.notes.find(n => n.id === "beta.md")!;
    const betaEdges = r.edges.filter(e => e.from === "beta.md");
    const resolved = betaEdges.filter(e => e.resolved).map(e => e.to);
    expect(resolved).toContain("alpha.md");
    const unresolved = betaEdges.filter(e => !e.resolved);
    expect(unresolved.map(e => e.to)).toContain("nonexistent");
    // alpha -> sub/gamma via wikilink with alias
    const alphaEdges = r.edges.filter(e => e.from === "alpha.md");
    expect(alphaEdges.some(e => e.resolved && e.to === "sub/gamma.md")).toBe(true);
    // alpha -> delta via markdown link
    expect(alphaEdges.some(e => e.resolved && e.to === "delta.md")).toBe(true);
  });
});
