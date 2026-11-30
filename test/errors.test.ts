import { describe, it, expect, vi, afterEach } from "vitest";
import { analyzeVault } from "../src/core/analyze.js";
import { VaultMapError } from "../src/core/errors.js";
import { run } from "../src/cli/cli.js";
import { createServer } from "../src/server/server.js";
import type { AddressInfo } from "node:net";

describe("friendly errors", () => {
  afterEach(() => vi.restoreAllMocks());

  it("analyzeVault throws VaultMapError for missing vault", async () => {
    await expect(analyzeVault("does/not/exist")).rejects.toBeInstanceOf(VaultMapError);
    await expect(analyzeVault("does/not/exist")).rejects.toThrow(/Vault not found/);
  });

  it("analyzeVault throws for non-directory vault", async () => {
    await expect(analyzeVault("package.json")).rejects.toThrow(/not a directory/);
  });

  it("analyzeVault throws for bad threshold", async () => {
    await expect(analyzeVault("test/fixtures/vault", { thresholdDays: -1 })).rejects.toThrow(/Invalid thresholdDays/);
  });

  it("CLI prints clean message and exits 1 on missing vault", async () => {
    const errs: string[] = [];
    vi.spyOn(console, "error").mockImplementation((m: any) => errs.push(String(m)));
    const code = await run(["scan", "does/not/exist"]);
    expect(code).toBe(1);
    expect(errs[0]).toMatch(/^Error: Vault not found/);
    expect(errs[0]).not.toMatch(/ENOENT|at /);
  });

  it("server returns 404 for missing vault", async () => {
    const server = createServer();
    await new Promise<void>(r => server.listen(0, r));
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/report?vault=does/not/exist`);
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toMatch(/Vault not found/);
    server.close();
  });

  it("server returns 400 for non-directory vault", async () => {
    const server = createServer();
    await new Promise<void>(r => server.listen(0, r));
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/report?vault=package.json`);
    expect(res.status).toBe(400);
    server.close();
  });

  it("server returns 400 for bad thresholdDays", async () => {
    const server = createServer();
    await new Promise<void>(r => server.listen(0, r));
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/report?vault=test/fixtures/vault&thresholdDays=abc`);
    expect(res.status).toBe(400);
    server.close();
  });
});
