import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createServer } from "../src/server/server.js";

let server: Server; let base: string;
beforeAll(async () => {
  server = createServer();
  await new Promise<void>(r => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>(r => server.close(() => r())));

async function post(body: unknown) {
  const res = await fetch(`${base}/api/apply`, { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) });
  return { status: res.status, json: await res.json() };
}

describe("/api/apply validation", () => {
  it("400s on missing suggestion", async () => {
    const r = await post({ vaultPath: "/tmp" });
    expect(r.status).toBe(400);
    expect(r.json.error).toMatch(/suggestion/);
  });
  it("400s on malformed action", async () => {
    const r = await post({ vaultPath: "/tmp", suggestion: { action: { type: "link-orphan" } } });
    expect(r.status).toBe(400);
    expect(r.json.error).toMatch(/Invalid suggestion/);
  });
  it("400s on unknown action type", async () => {
    const r = await post({ vaultPath: "/tmp", suggestion: { action: { type: "nope" } } });
    expect(r.status).toBe(400);
  });
  it("400s on invalid JSON", async () => {
    const r = await post("not json");
    expect(r.status).toBe(400);
  });
  it("400s on missing vaultPath", async () => {
    const r = await post({ suggestion: { action: { type: "archive-stale", noteId: "x.md" } } });
    expect(r.status).toBe(400);
  });
});
