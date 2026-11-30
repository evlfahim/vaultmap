import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { VaultMapError } from "./errors.js";

export interface LinkRef {
  raw: string;
  target: string;
  alias?: string;
  type: "wikilink" | "embed" | "markdown";
}

export interface Note {
  id: string; // vault-relative posix path
  path: string; // absolute path
  title: string;
  tags: string[];
  links: LinkRef[];
  mtimeMs: number;
}

export interface Edge {
  from: string; // note id
  to: string; // resolved note id (posix relative) or raw target if unresolved
  resolved: boolean;
  type: LinkRef["type"];
}

export interface ScanResult {
  vaultPath: string;
  notes: Note[];
  edges: Edge[];
}

async function listMarkdownFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith(".")) continue;
      out.push(...(await listMarkdownFiles(full)));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      out.push(full);
    }
  }
  return out;
}

function parseFrontmatter(content: string): { tags: string[]; body: string } {
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { tags: [], body: content };
  const fm = m[1];
  const tags: string[] = [];
  const tagLine = fm.match(/^tags:\s*(.*)$/m);
  if (tagLine) {
    const raw = tagLine[1].trim();
    if (raw.startsWith("[")) {
      for (const t of raw.replace(/[\[\]]/g, "").split(",")) {
        const tag = t.trim().replace(/^#/, "");
        if (tag) tags.push(tag);
      }
    } else if (raw) {
      tags.push(raw.replace(/^#/, ""));
    }
  }
  return { tags, body: content.slice(m[0].length) };
}

function extractLinks(body: string): LinkRef[] {
  const links: LinkRef[] = [];
  // embeds and wikilinks: ![[target|alias]] or [[target|alias]]
  const wikiRe = /(!?)\[\[([^\]]+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = wikiRe.exec(body)) !== null) {
    const isEmbed = m[1] === "!";
    const parts = m[2].split("|");
    const target = parts[0].trim();
    const alias = parts[1]?.trim();
    if (!target) continue;
    links.push({ raw: m[0], target, alias, type: isEmbed ? "embed" : "wikilink" });
  }
  // markdown links: [text](target) — skip images ![alt](src)? keep as markdown links too
  const mdRe = /(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  while ((m = mdRe.exec(body)) !== null) {
    const target = m[3].trim();
    if (!target || target.startsWith("http://") || target.startsWith("https://") || target.startsWith("#")) continue;
    links.push({ raw: m[0], target, type: "markdown" });
  }
  return links;
}

function titleFromBody(body: string, fallback: string): string {
  const h = body.match(/^#\s+(.+)$/m);
  if (h) return h[1].trim();
  return fallback;
}

export async function scanVault(vaultPath: string): Promise<ScanResult> {
  const absVault = path.resolve(vaultPath);
  let st;
  try {
    st = await stat(absVault);
  } catch {
    throw new VaultMapError("VAULT_NOT_FOUND", `Vault not found: ${vaultPath}`);
  }
  if (!st.isDirectory()) throw new VaultMapError("VAULT_NOT_DIR", `Vault is not a directory: ${vaultPath}`);
  const files = await listMarkdownFiles(absVault);
  const notes: Note[] = [];
  for (const file of files) {
    const rel = path.relative(absVault, file).split(path.sep).join("/");
    const content = await readFile(file, "utf8");
    const st = await stat(file);
    const { tags, body } = parseFrontmatter(content);
    const links = extractLinks(body);
    const title = titleFromBody(body, path.basename(rel, ".md"));
    notes.push({ id: rel, path: file, title, tags, links, mtimeMs: st.mtimeMs });
  }

  // index by basename (no ext) and by posix path
  const byBasename = new Map<string, string>();
  const byPath = new Map<string, string>();
  for (const n of notes) {
    const base = path.basename(n.id, ".md");
    if (!byBasename.has(base)) byBasename.set(base, n.id);
    byPath.set(n.id, n.id);
    byPath.set(n.id.replace(/\.md$/, ""), n.id);
  }

  const edges: Edge[] = [];
  for (const note of notes) {
    for (const link of note.links) {
      let resolved: string | undefined;
      if (link.type === "markdown") {
        const target = link.target.replace(/^\.\//, "");
        const dir = path.posix.dirname(note.id);
        const cand = path.posix.normalize(path.posix.join(dir === "." ? "" : dir, target));
        const candNoExt = cand.replace(/\.md$/, "");
        if (byPath.has(cand)) resolved = byPath.get(cand);
        else if (byPath.has(candNoExt)) resolved = byPath.get(candNoExt);
        else if (byPath.has(cand + ".md")) resolved = byPath.get(cand + ".md");
        else if (byBasename.has(path.basename(cand, ".md"))) resolved = byBasename.get(path.basename(cand, ".md"));
      } else {
        const t = link.target.replace(/^\.\//, "");
        if (byPath.has(t)) resolved = byPath.get(t);
        else if (byPath.has(t + ".md")) resolved = byPath.get(t + ".md");
        else if (byBasename.has(t)) resolved = byBasename.get(t);
        else if (byBasename.has(path.basename(t, ".md"))) resolved = byBasename.get(path.basename(t, ".md"));
      }
      edges.push({ from: note.id, to: resolved ?? link.target, resolved: !!resolved, type: link.type });
    }
  }

  return { vaultPath: absVault, notes, edges };
}
