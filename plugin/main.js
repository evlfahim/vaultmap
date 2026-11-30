"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// plugin/main.ts
var main_exports = {};
__export(main_exports, {
  VIEW_TYPE: () => VIEW_TYPE,
  VaultMapView: () => VaultMapView,
  default: () => VaultMapPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/core/scanner.ts
var import_promises = require("node:fs/promises");
var import_node_path = __toESM(require("node:path"), 1);
async function listMarkdownFiles(dir) {
  const out = [];
  for (const entry of await (0, import_promises.readdir)(dir, { withFileTypes: true })) {
    const full = import_node_path.default.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith(".")) continue;
      out.push(...await listMarkdownFiles(full));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      out.push(full);
    }
  }
  return out;
}
function parseFrontmatter(content) {
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { tags: [], body: content };
  const fm = m[1];
  const tags = [];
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
function extractLinks(body) {
  const links = [];
  const wikiRe = /(!?)\[\[([^\]]+)\]\]/g;
  let m;
  while ((m = wikiRe.exec(body)) !== null) {
    const isEmbed = m[1] === "!";
    const parts = m[2].split("|");
    const target = parts[0].trim();
    const alias = parts[1]?.trim();
    if (!target) continue;
    links.push({ raw: m[0], target, alias, type: isEmbed ? "embed" : "wikilink" });
  }
  const mdRe = /(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  while ((m = mdRe.exec(body)) !== null) {
    const target = m[3].trim();
    if (!target || target.startsWith("http://") || target.startsWith("https://") || target.startsWith("#")) continue;
    links.push({ raw: m[0], target, type: "markdown" });
  }
  return links;
}
function titleFromBody(body, fallback) {
  const h = body.match(/^#\s+(.+)$/m);
  if (h) return h[1].trim();
  return fallback;
}
async function scanVault(vaultPath) {
  const absVault = import_node_path.default.resolve(vaultPath);
  const files = await listMarkdownFiles(absVault);
  const notes = [];
  for (const file of files) {
    const rel = import_node_path.default.relative(absVault, file).split(import_node_path.default.sep).join("/");
    const content = await (0, import_promises.readFile)(file, "utf8");
    const st = await (0, import_promises.stat)(file);
    const { tags, body } = parseFrontmatter(content);
    const links = extractLinks(body);
    const title = titleFromBody(body, import_node_path.default.basename(rel, ".md"));
    notes.push({ id: rel, path: file, title, tags, links, mtimeMs: st.mtimeMs });
  }
  const byBasename = /* @__PURE__ */ new Map();
  const byPath = /* @__PURE__ */ new Map();
  for (const n of notes) {
    const base = import_node_path.default.basename(n.id, ".md");
    if (!byBasename.has(base)) byBasename.set(base, n.id);
    byPath.set(n.id, n.id);
    byPath.set(n.id.replace(/\.md$/, ""), n.id);
  }
  const edges = [];
  for (const note of notes) {
    for (const link of note.links) {
      let resolved;
      if (link.type === "markdown") {
        const target = link.target.replace(/^\.\//, "");
        const dir = import_node_path.default.posix.dirname(note.id);
        const cand = import_node_path.default.posix.normalize(import_node_path.default.posix.join(dir === "." ? "" : dir, target));
        const candNoExt = cand.replace(/\.md$/, "");
        if (byPath.has(cand)) resolved = byPath.get(cand);
        else if (byPath.has(candNoExt)) resolved = byPath.get(candNoExt);
        else if (byPath.has(cand + ".md")) resolved = byPath.get(cand + ".md");
        else if (byBasename.has(import_node_path.default.basename(cand, ".md"))) resolved = byBasename.get(import_node_path.default.basename(cand, ".md"));
      } else {
        const t = link.target.replace(/^\.\//, "");
        if (byPath.has(t)) resolved = byPath.get(t);
        else if (byPath.has(t + ".md")) resolved = byPath.get(t + ".md");
        else if (byBasename.has(t)) resolved = byBasename.get(t);
        else if (byBasename.has(import_node_path.default.basename(t, ".md"))) resolved = byBasename.get(import_node_path.default.basename(t, ".md"));
      }
      edges.push({ from: note.id, to: resolved ?? link.target, resolved: !!resolved, type: link.type });
    }
  }
  return { vaultPath: absVault, notes, edges };
}

// src/core/graph.ts
function buildGraph(scan) {
  const inbound = /* @__PURE__ */ new Map();
  const outbound = /* @__PURE__ */ new Map();
  for (const e of scan.edges) {
    outbound.set(e.from, (outbound.get(e.from) ?? 0) + 1);
    if (e.resolved) inbound.set(e.to, (inbound.get(e.to) ?? 0) + 1);
  }
  const nodes = scan.notes.map((n) => {
    const inb = inbound.get(n.id) ?? 0;
    const out = outbound.get(n.id) ?? 0;
    return { id: n.id, title: n.title, inbound: inb, outbound: out, isOrphan: inb === 0 && out === 0 };
  });
  const orphans = nodes.filter((n) => n.isOrphan).map((n) => n.id);
  const deadLinks = scan.edges.filter((e) => !e.resolved).map((e) => ({ from: e.from, target: e.to, type: e.type }));
  return { nodes, edges: scan.edges, orphans, deadLinks };
}

// src/core/cluster.ts
function folderOf(id) {
  const idx = id.lastIndexOf("/");
  return idx === -1 ? "root" : id.slice(0, idx);
}
function clusterNotes(scan) {
  const ids = scan.notes.map((n) => n.id);
  const idSet = new Set(ids);
  const adj = /* @__PURE__ */ new Map();
  for (const id of ids) adj.set(id, /* @__PURE__ */ new Set());
  for (const e of scan.edges) {
    if (!e.resolved) continue;
    if (!idSet.has(e.from) || !idSet.has(e.to)) continue;
    if (e.from === e.to) continue;
    adj.get(e.from).add(e.to);
    adj.get(e.to).add(e.from);
  }
  const seen = /* @__PURE__ */ new Set();
  const components = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const comp = [];
    const stack = [id];
    seen.add(id);
    while (stack.length) {
      const cur = stack.pop();
      comp.push(cur);
      for (const nb of adj.get(cur)) {
        if (!seen.has(nb)) {
          seen.add(nb);
          stack.push(nb);
        }
      }
    }
    components.push(comp.sort());
  }
  const noteById = new Map(scan.notes.map((n) => [n.id, n]));
  const clusters = components.map((comp) => {
    const folderCount = /* @__PURE__ */ new Map();
    for (const id of comp) {
      const f = folderOf(id);
      folderCount.set(f, (folderCount.get(f) ?? 0) + 1);
    }
    let best = "";
    let bestCount = -1;
    for (const [f, c] of folderCount) {
      if (c > bestCount || c === bestCount && f < best) {
        best = f;
        bestCount = c;
      }
    }
    const label = best;
    return { id: label, label, noteIds: comp, size: comp.length };
  });
  const seenIds = /* @__PURE__ */ new Map();
  for (const c of clusters) {
    const n = seenIds.get(c.id) ?? 0;
    seenIds.set(c.id, n + 1);
    if (n > 0) c.id = `${c.id}#${n + 1}`;
  }
  clusters.sort((a, b) => b.size - a.size || a.label.localeCompare(b.label));
  return clusters;
}

// src/core/staleness.ts
var DAY_MS = 24 * 60 * 60 * 1e3;
function computeStaleness(scan, graph, opts = {}) {
  const thresholdDays = opts.thresholdDays ?? 30;
  const now = opts.now ?? Date.now();
  const staleNotes = scan.notes.map((n) => ({ id: n.id, title: n.title, mtimeMs: n.mtimeMs, ageDays: (now - n.mtimeMs) / DAY_MS })).filter((n) => n.ageDays > thresholdDays).sort((a, b) => b.ageDays - a.ageDays);
  const missingLinks = graph.deadLinks.map((d) => ({ from: d.from, target: d.target, type: d.type }));
  return { thresholdDays, now, staleNotes, missingLinks };
}

// src/core/tidy.ts
var KIND_SCORE = {
  "fix-dead-link": 30,
  "link-orphan": 20,
  "archive-stale": 10
};
function folderOf2(id) {
  const idx = id.lastIndexOf("/");
  return idx === -1 ? "" : id.slice(0, idx);
}
function buildSuggestions(scan, graph, clusters, staleness, opts = {}) {
  const suggestions = [];
  const noteById = new Map(scan.notes.map((n) => [n.id, n]));
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const hubs = [...graph.nodes].sort((a, b) => b.inbound - a.inbound || b.outbound - a.outbound || a.id.localeCompare(b.id));
  const globalHub = hubs[0];
  for (const d of graph.deadLinks) {
    suggestions.push({
      id: `fix-dead-link:${d.from}:${d.target}`,
      kind: "fix-dead-link",
      title: `Create missing note "${d.target}"`,
      detail: `${d.from} links to missing "${d.target}" (${d.type})`,
      score: KIND_SCORE["fix-dead-link"],
      noteId: d.from,
      target: d.target,
      action: { type: "create-missing-note", target: d.target, from: d.from }
    });
  }
  for (const orphanId of graph.orphans) {
    const orphan = noteById.get(orphanId);
    if (!orphan) continue;
    const orphanFolder = folderOf2(orphanId);
    const sameFolder = hubs.find((n) => n.id !== orphanId && folderOf2(n.id) === orphanFolder);
    const hub = sameFolder ?? (globalHub && globalHub.id !== orphanId ? globalHub : void 0);
    if (!hub) continue;
    suggestions.push({
      id: `link-orphan:${orphanId}`,
      kind: "link-orphan",
      title: `Link orphan "${orphan.title}" to "${hub.id}"`,
      detail: `Orphan note with no inbound/outbound links; hub has ${hub.inbound} inbound`,
      score: KIND_SCORE["link-orphan"] + Math.min(hub.inbound, 5),
      noteId: orphanId,
      target: hub.id,
      action: { type: "link-orphan", orphanId, hubId: hub.id }
    });
  }
  for (const s of staleness.staleNotes) {
    suggestions.push({
      id: `archive-stale:${s.id}`,
      kind: "archive-stale",
      title: `Archive stale note "${s.title}"`,
      detail: `Untouched for ${Math.round(s.ageDays)} days (threshold ${staleness.thresholdDays}d)`,
      score: KIND_SCORE["archive-stale"] + Math.min(Math.floor(s.ageDays / 30), 5),
      noteId: s.id,
      action: { type: "archive-stale", noteId: s.id }
    });
  }
  suggestions.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return suggestions;
}

// src/core/report.ts
function buildReport(scan, graph, clusters, staleness, suggestions, opts = {}) {
  const now = opts.now ?? Date.now();
  return {
    generatedAt: new Date(now).toISOString(),
    vaultPath: scan.vaultPath,
    summary: {
      notes: scan.notes.length,
      edges: scan.edges.length,
      clusters: clusters.length,
      orphans: graph.orphans.length,
      deadLinks: graph.deadLinks.length,
      staleNotes: staleness.staleNotes.length,
      suggestions: suggestions.length
    },
    clusters: clusters.map((c) => ({ id: c.id, label: c.label, size: c.size, noteIds: [...c.noteIds] })),
    orphans: [...graph.orphans],
    deadLinks: graph.deadLinks.map((d) => ({ from: d.from, target: d.target, type: d.type })),
    staleNotes: staleness.staleNotes.map((s) => ({ id: s.id, title: s.title, ageDays: Math.round(s.ageDays * 10) / 10 })),
    suggestions: suggestions.map((s) => ({ id: s.id, kind: s.kind, title: s.title, detail: s.detail, score: s.score }))
  };
}

// src/core/analyze.ts
async function analyzeVault(vaultPath, opts = {}) {
  const scan = await scanVault(vaultPath);
  const graph = buildGraph(scan);
  const clusters = clusterNotes(scan);
  const staleness = computeStaleness(scan, graph, { thresholdDays: opts.thresholdDays, now: opts.now });
  const suggestions = buildSuggestions(scan, graph, clusters, staleness, { now: opts.now });
  const report = buildReport(scan, graph, clusters, staleness, suggestions, { now: opts.now });
  return { scan, graph, clusters, staleness, suggestions, report };
}

// plugin/model.ts
function buildViewModel(report) {
  const s = report.summary;
  return {
    title: "VaultMap",
    summaryLines: [
      `Notes: ${s.notes}`,
      `Edges: ${s.edges}`,
      `Clusters: ${s.clusters}`,
      `Orphans: ${s.orphans}`,
      `Dead links: ${s.deadLinks}`,
      `Stale: ${s.staleNotes}`,
      `Suggestions: ${s.suggestions}`
    ],
    suggestions: report.suggestions.map((s2) => ({ id: s2.id, kind: s2.kind, title: s2.title, detail: s2.detail, score: s2.score })),
    orphans: [...report.orphans],
    deadLinks: report.deadLinks.map((d) => ({ from: d.from, target: d.target })),
    staleNotes: report.staleNotes.map((n) => ({ id: n.id, title: n.title, ageDays: n.ageDays }))
  };
}

// plugin/main.ts
var VIEW_TYPE = "vaultmap-view";
var VaultMapView = class extends import_obsidian.ItemView {
  constructor(leaf) {
    super(leaf);
  }
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "VaultMap";
  }
  async onOpen() {
    this.render("Loading\u2026");
    const vaultPath = this.app.vault?.adapter?.basePath ?? "";
    try {
      const analysis = await analyzeVault(vaultPath);
      const vm = buildViewModel(analysis.report);
      this.render(vm);
    } catch (err) {
      this.render(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  async onRefresh() {
    await this.onOpen();
  }
  render(content) {
    const root = this.containerEl.children[1];
    root.empty();
    root.addClass("vaultmap-view");
    if (typeof content === "string") {
      root.createEl("p", { text: content });
      return;
    }
    root.createEl("h2", { text: content.title });
    const ul = root.createEl("ul", { cls: "vaultmap-summary" });
    for (const line of content.summaryLines) ul.createEl("li", { text: line });
    if (content.suggestions.length) {
      root.createEl("h3", { text: "Suggestions" });
      for (const s of content.suggestions) {
        const li = root.createEl("div", { cls: "vaultmap-suggestion" });
        li.createEl("strong", { text: s.title });
        li.createEl("div", { text: s.detail, cls: "vaultmap-detail" });
      }
    }
    if (content.orphans.length) {
      root.createEl("h3", { text: "Orphans" });
      for (const o of content.orphans) root.createEl("div", { text: o, cls: "vaultmap-item" });
    }
    if (content.deadLinks.length) {
      root.createEl("h3", { text: "Dead links" });
      for (const d of content.deadLinks) root.createEl("div", { text: `${d.from} \u2192 ${d.target}`, cls: "vaultmap-item" });
    }
    if (content.staleNotes.length) {
      root.createEl("h3", { text: "Stale" });
      for (const n of content.staleNotes) root.createEl("div", { text: `${n.title} (${n.ageDays}d)`, cls: "vaultmap-item" });
    }
  }
};
var VaultMapPlugin = class extends import_obsidian.Plugin {
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new VaultMapView(leaf));
    this.addRibbonIcon("map", "VaultMap", () => {
      this.activateView();
    });
    this.addCommand({
      id: "open-vaultmap",
      name: "Open VaultMap sidebar",
      callback: () => this.activateView()
    });
  }
  async activateView() {
    const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0] ?? this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  VIEW_TYPE,
  VaultMapView
});
