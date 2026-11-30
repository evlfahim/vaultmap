import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, cp, rm, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { analyzeVault } from "../src/core/analyze.js";
import { applySuggestion } from "../src/core/apply.js";

const FIXTURE = path.resolve(__dirname, "fixtures/vault");

describe("analyzeVault", () => {
  it("runs the full pipeline on the fixture vault", async () => {
    const a = await analyzeVault(FIXTURE, { now: Date.now() });
    expect(a.scan.notes.length).toBeGreaterThan(0);
    expect(a.report.summary.notes).toBe(a.scan.notes.length);
    expect(a.suggestions.length).toBe(a.report.summary.suggestions);
  });
});

describe("applySuggestion", () => {
  let tmp: string;
  beforeEach(async () => {
    tmp = await mkdtemp(path.join(tmpdir(), "vaultmap-apply-"));
    await cp(FIXTURE, tmp, { recursive: true });
  });
  afterEach(async () => { await rm(tmp, { recursive: true, force: true }); });

  it("creates a missing note for a fix-dead-link suggestion", async () => {
    const a = await analyzeVault(tmp);
    const s = a.suggestions.find(s => s.kind === "fix-dead-link");
    expect(s).toBeDefined();
    const r = await applySuggestion(tmp, s!);
    expect(r.ok).toBe(true);
    const content = await readFile(path.join(tmp, "nonexistent.md"), "utf8");
    expect(content).toContain("# nonexistent");
  });

  it("links an orphan to a hub", async () => {
    const a = await analyzeVault(tmp);
    const s = a.suggestions.find(s => s.kind === "link-orphan");
    expect(s).toBeDefined();
    const r = await applySuggestion(tmp, s!);
    expect(r.ok).toBe(true);
    const content = await readFile(path.join(tmp, s!.action.type === "link-orphan" ? s!.action.orphanId : ""), "utf8");
    expect(content).toContain("[[");
  });

  it("archives a stale note", async () => {
    // make a note old
    await mkdir(path.join(tmp, "old"), { recursive: true });
    await writeFile(path.join(tmp, "old", "ancient.md"), "# Ancient\n");
    const old = Date.now() - 400 * 24 * 60 * 60 * 1000;
    const { utimes } = await import("node:fs/promises");
    await utimes(path.join(tmp, "old", "ancient.md"), old / 1000, old / 1000);
    const a = await analyzeVault(tmp, { thresholdDays: 30 });
    const s = a.suggestions.find(s => s.kind === "archive-stale" && s.noteId === "old/ancient.md");
    expect(s).toBeDefined();
    const r = await applySuggestion(tmp, s!);
    expect(r.ok).toBe(true);
    const archived = await readFile(path.join(tmp, "_archive", "ancient.md"), "utf8");
    expect(archived).toContain("Ancient");
  });
});

describe("validateSuggestion", () => {
  it("rejects malformed bodies", async () => {
    const { validateSuggestion } = await import("../src/core/apply.js");
    expect(validateSuggestion(null).ok).toBe(false);
    expect(validateSuggestion({}).ok).toBe(false);
    expect(validateSuggestion({ action: null }).ok).toBe(false);
    expect(validateSuggestion({ action: { type: "link-orphan" } }).ok).toBe(false);
    expect(validateSuggestion({ action: { type: "bogus" } }).ok).toBe(false);
    expect(validateSuggestion({ action: { type: "link-orphan", orphanId: "a.md", hubId: "b.md" } }).ok).toBe(true);
    expect(validateSuggestion({ action: { type: "create-missing-note", target: "t", from: "f" } }).ok).toBe(true);
    expect(validateSuggestion({ action: { type: "archive-stale", noteId: "n.md" } }).ok).toBe(true);
  });
});
