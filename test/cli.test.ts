import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { parseArgs, run } from "../src/cli/cli.js";

const FIXTURE = "test/fixtures/vault";

describe("cli parseArgs", () => {
  it("parses scan command with defaults", () => {
    const a = parseArgs(["scan", "vault"]);
    expect(a.command).toBe("scan");
    expect(a.vault).toBe("vault");
    expect(a.format).toBe("markdown");
  });
  it("parses --json and --threshold", () => {
    const a = parseArgs(["scan", "v", "--json", "--threshold", "7"]);
    expect(a.format).toBe("json");
    expect(a.thresholdDays).toBe(7);
  });
  it("rejects bad threshold", () => {
    expect(() => parseArgs(["scan", "v", "--threshold", "abc"])).toThrow();
  });
});

describe("cli run", () => {
  let logs: string[];
  let errs: string[];
  beforeEach(() => {
    logs = []; errs = [];
    vi.spyOn(console, "log").mockImplementation((m: any) => logs.push(String(m)));
    vi.spyOn(console, "error").mockImplementation((m: any) => errs.push(String(m)));
  });
  afterEach(() => vi.restoreAllMocks());

  it("prints markdown report for fixture vault", async () => {
    const code = await run(["scan", FIXTURE]);
    expect(code).toBe(0);
    expect(logs[0]).toContain("# VaultMap Report");
    expect(logs[0]).toContain("Suggestions");
  });

  it("prints JSON report", async () => {
    const code = await run(["scan", FIXTURE, "--json"]);
    expect(code).toBe(0);
    const report = JSON.parse(logs[0]);
    expect(report.summary.notes).toBeGreaterThan(0);
    expect(report.summary.suggestions).toBeGreaterThan(0);
  });

  it("returns 2 when vault missing", async () => {
    const code = await run(["scan"]);
    expect(code).toBe(2);
  });

  it("returns 1 for missing vault path", async () => {
    const code = await run(["scan", "does/not/exist"]);
    expect(code).toBe(1);
  });
});
