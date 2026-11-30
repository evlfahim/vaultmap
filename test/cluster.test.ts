import { describe, it, expect } from "vitest";
import path from "node:path";
import { scanVault } from "../src/core/scanner.js";
import { clusterNotes } from "../src/core/cluster.js";

const vault = path.resolve(__dirname, "fixtures/vault");

describe("clusterNotes", () => {
  it("groups linked notes into one connected component", async () => {
    const clusters = clusterNotes(await scanVault(vault));
    const main = clusters.find(c => c.noteIds.includes("alpha.md"))!;
    expect(main.noteIds.sort()).toEqual(["alpha.md", "beta.md", "delta.md", "sub/gamma.md"]);
  });

  it("isolates orphan as its own cluster", async () => {
    const clusters = clusterNotes(await scanVault(vault));
    const orphan = clusters.find(c => c.noteIds.includes("orphan.md"))!;
    expect(orphan.noteIds).toEqual(["orphan.md"]);
  });

  it("labels clusters by dominant folder", async () => {
    const clusters = clusterNotes(await scanVault(vault));
    const main = clusters.find(c => c.noteIds.includes("alpha.md"))!;
    expect(main.label).toBe("root");
  });
});

describe("cluster label uniqueness", () => {
  it("gives unique labels to same-folder components", async () => {
    const clusters = clusterNotes(await scanVault(vault));
    const labels = clusters.map(c => c.label);
    expect(new Set(labels).size).toBe(labels.length);
    const ids = clusters.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
