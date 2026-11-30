import { describe, it, expect } from "vitest";
import { createCore, VAULTMAP_VERSION } from "../src/core/index.js";

describe("vaultmap-core scaffold", () => {
  it("exposes version", () => {
    expect(createCore().version).toBe(VAULTMAP_VERSION);
  });
});
