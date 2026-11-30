import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeVault } from "../core/analyze.js";
import { applySuggestion } from "../core/apply.js";
import type { Suggestion } from "../core/tidy.js";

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

export function createServer(): http.Server {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (url.pathname === "/api/report" && req.method === "GET") {
        const vault = url.searchParams.get("vault");
        if (!vault) return sendJson(res, 400, { error: "missing vault query param" });
        const thresholdDays = url.searchParams.get("thresholdDays");
        const analysis = await analyzeVault(vault, {
          thresholdDays: thresholdDays ? Number(thresholdDays) : undefined,
        });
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
        if (!body.vaultPath || !body.suggestion) return sendJson(res, 400, { error: "vaultPath and suggestion required" });
        const result = await applySuggestion(body.vaultPath, body.suggestion as Suggestion);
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
      sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
  });
}

// run directly
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = Number(process.env.PORT ?? 4173);
  createServer().listen(port, () => {
    console.log(`VaultMap UI on http://localhost:${port}`);
  });
}
