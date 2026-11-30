import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeVault } from "../core/analyze.js";
import { applySuggestion, validateSuggestion } from "../core/apply.js";
import { VaultMapError } from "../core/errors.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = path.join(__dirname, "static");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(res: http.ServerResponse, status: number, body: unknown) {
  const data = JSON.stringify(body, null, 2);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(data);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", c => { data += c; if (data.length > 1_000_000) reject(new Error("body too large")); });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

function statusFor(err: unknown): number {
  if (err instanceof VaultMapError) {
    if (err.code === "VAULT_NOT_FOUND") return 404;
    if (err.code === "VAULT_NOT_DIR") return 400;
    if (err.code === "BAD_THRESHOLD") return 400;
  }
  return 500;
}

export function createServer(): http.Server {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (url.pathname === "/api/report" && req.method === "GET") {
        const vault = url.searchParams.get("vault");
        if (!vault) return sendJson(res, 400, { error: "missing vault query param" });
        const thresholdDays = url.searchParams.get("thresholdDays");
        const parsed = thresholdDays === null ? undefined : Number(thresholdDays);
        if (parsed !== undefined && (!Number.isFinite(parsed) || parsed < 0)) {
          return sendJson(res, 400, { error: "thresholdDays must be a non-negative number" });
        }
        const analysis = await analyzeVault(vault, { thresholdDays: parsed });
        return sendJson(res, 200, {
          report: analysis.report,
          clusters: analysis.clusters,
          suggestions: analysis.suggestions,
          graph: analysis.graph,
          staleness: analysis.staleness,
          scan: { notes: analysis.scan.notes.map(n => ({ id: n.id, title: n.title, tags: n.tags, mtimeMs: n.mtimeMs })) },
        });
      }
      if (url.pathname === "/api/apply" && req.method === "POST") {
        const body = JSON.parse(await readBody(req));
        if (typeof body !== "object" || body === null || Array.isArray(body)) return sendJson(res, 400, { error: "body must be an object" });
        if (typeof body.vaultPath !== "string" || !body.vaultPath) return sendJson(res, 400, { error: "vaultPath must be a non-empty string" });
        if (!("suggestion" in body)) return sendJson(res, 400, { error: "suggestion is required" });
        const v = validateSuggestion(body.suggestion);
        if (!v.ok) return sendJson(res, 400, { error: `Invalid suggestion: ${v.error}` });
        const result = await applySuggestion(body.vaultPath, v.suggestion!);
        return sendJson(res, result.ok ? 200 : 400, result);
      }
      if (url.pathname === "/api/health") return sendJson(res, 200, { ok: true });

      // static
      let rel = url.pathname === "/" ? "/index.html" : url.pathname;
      const file = path.join(STATIC_DIR, path.normalize(rel).replace(/^([/\\])+/, ""));
      if (!file.startsWith(STATIC_DIR)) return sendJson(res, 403, { error: "forbidden" });
      const data = await readFile(file);
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] ?? "application/octet-stream" });
      res.end(data);
    } catch (err) {
      if (err instanceof SyntaxError) return sendJson(res, 400, { error: "invalid JSON body" });
      const status = statusFor(err);
      const msg = err instanceof Error ? err.message : String(err);
      if (status === 500 && err instanceof Error && "code" in err && (err as NodeJS.ErrnoException).code === "ENOENT") {
        return sendJson(res, 404, { error: `Not found: ${msg}` });
      }
      return sendJson(res, status, { error: msg });
    }
  });
}

// run directly
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = Number(process.env.PORT ?? 4173);
  const server = createServer();
  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      console.error(`Error: port ${port} is already in use. Set PORT to a free port (e.g. PORT=4174 npm run web).`);
      process.exit(1);
    }
    console.error(`Error: ${err.message}`);
    process.exit(1);
  });
  server.listen(port, () => {
    console.log(`VaultMap UI on http://localhost:${port}`);
  });
}
