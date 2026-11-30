import { describe, it, expect } from "vitest";
import { analyzeVault } from "../src/core/analyze.js";
import { buildViewModel } from "../plugin/model.js";

describe("plugin view model", () => {
  it("builds a sidebar view model from a fixture-vault report", async () => {
    const analysis = await analyzeVault("test/fixtures/vault");
    const vm = buildViewModel(analysis.report);
    expect(vm.title).toBe("VaultMap");
    expect(vm.summaryLines.join(" ")).toContain("Notes: 5");
    expect(vm.suggestions.length).toBeGreaterThan(0);
    expect(vm.orphans.length).toBeGreaterThan(0);
  });
});
