import { Plugin, ItemView, WorkspaceLeaf, Notice } from "obsidian";
import { analyzeVault } from "../src/core/analyze.js";
import { buildViewModel } from "./model.js";

export const VIEW_TYPE = "vaultmap-view";

export class VaultMapView extends ItemView {
  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }

  getDisplayText(): string {
    return "VaultMap";
  }

  async onOpen(): Promise<void> {
    this.render("Loading…");
    const vaultPath = (this.app as any).vault?.adapter?.basePath ?? "";
    try {
      const analysis = await analyzeVault(vaultPath);
      const vm = buildViewModel(analysis.report);
      this.render(vm);
    } catch (err) {
      this.render(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async onRefresh(): Promise<void> {
    await this.onOpen();
  }

  private render(content: any): void {
    const root = this.containerEl.children[1] as HTMLElement;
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
      for (const d of content.deadLinks) root.createEl("div", { text: `${d.from} → ${d.target}`, cls: "vaultmap-item" });
    }
    if (content.staleNotes.length) {
      root.createEl("h3", { text: "Stale" });
      for (const n of content.staleNotes) root.createEl("div", { text: `${n.title} (${n.ageDays}d)`, cls: "vaultmap-item" });
    }
  }
}

export default class VaultMapPlugin extends Plugin {
  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE, leaf => new VaultMapView(leaf));
    this.addRibbonIcon("map", "VaultMap", () => {
      this.activateView();
    });
    this.addCommand({
      id: "open-vaultmap",
      name: "Open VaultMap sidebar",
      callback: () => this.activateView(),
    });
  }

  async activateView(): Promise<void> {
    const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0] ?? this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
  }
}
