export const VAULTMAP_VERSION = "0.1.0";

export interface VaultMapCore {
  version: string;
}

export function createCore(): VaultMapCore {
  return { version: VAULTMAP_VERSION };
}

export * from "./errors.js";
export * from "./scanner.js";
export * from "./graph.js";
export * from "./cluster.js";
export * from "./staleness.js";
export * from "./tidy.js";
export * from "./report.js";

export * from "./analyze.js";
export * from "./apply.js";
