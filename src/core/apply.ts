import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import path from "node:path";
import type { Suggestion } from "./tidy.js";

export interface ApplyResult {
  ok: boolean;
  message: string;
  path?: string;
}

/** Apply a single tidy suggestion to the vault on disk. */
export async function applySuggestion(vaultPath: string, suggestion: Suggestion): Promise<ApplyResult> {
  const absVault = path.resolve(vaultPath);
  const action = suggestion.action;
  try {
    if (action.type === "create-missing-note") {
      const rel = action.target.endsWith(".md") ? action.target : `${action.target}.md`;
      const dest = path.join(absVault, rel);
      const existing = await readFile(dest, "utf8").catch(() => null);
      if (existing !== null) return { ok: false, message: `Note already exists: ${rel}`, path: rel };
      await mkdir(path.dirname(dest), { recursive: true });
      const title = action.target.replace(/\.md$/, "").split("/").pop() ?? action.target;
      await writeFile(dest, `# ${title}\n`, "utf8");
      return { ok: true, message: `Created note ${rel}`, path: rel };
    }
    if (action.type === "link-orphan") {
      const orphanPath = path.join(absVault, action.orphanId);
      const content = await readFile(orphanPath, "utf8");
      const hubBase = action.hubId.replace(/\.md$/, "").split("/").pop() ?? action.hubId;
      const link = `\n\nLinked to [[${hubBase}]]\n`;
      if (content.includes(`[[${hubBase}]]`)) return { ok: false, message: "Already linked", path: action.orphanId };
      await writeFile(orphanPath, content.replace(/\s*$/, "") + link, "utf8");
      return { ok: true, message: `Linked ${action.orphanId} to ${action.hubId}`, path: action.orphanId };
    }
    if (action.type === "archive-stale") {
      const src = path.join(absVault, action.noteId);
      const archiveDir = path.join(absVault, "_archive");
      await mkdir(archiveDir, { recursive: true });
      const base = path.basename(action.noteId);
      let dest = path.join(archiveDir, base);
      let i = 1;
      while (await readFile(dest, "utf8").then(() => true).catch(() => false)) {
        dest = path.join(archiveDir, `${path.basename(base, ".md")}-${i++}.md`);
      }
      await rename(src, dest);
      const rel = path.relative(absVault, dest).split(path.sep).join("/");
      return { ok: true, message: `Archived ${action.noteId} -> ${rel}`, path: rel };
    }
    return { ok: false, message: "Unknown action" };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}
