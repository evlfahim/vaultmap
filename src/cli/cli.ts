#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import { analyzeVault } from "../core/analyze.js";
import { reportToJson, reportToMarkdown } from "../core/report.js";

const USAGE = `Usage: vaultmap <command> [options]

Commands:
  scan <vault>   Scan a vault folder and print the report and suggestions

Options:
  --json         Output JSON instead of Markdown
  --markdown     Output Markdown (default)
  --threshold N  Stale threshold in days (default: 30)
  --help         Show this help
`;

interface CliArgs {
  command?: string;
  vault?: string;
  format: "json" | "markdown";
  thresholdDays?: number;
  help: boolean;
}

export function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { format: "markdown", help: false };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") args.help = true;
    else if (a === "--json") args.format = "json";
    else if (a === "--markdown") args.format = "markdown";
    else if (a === "--threshold") {
      const v = Number(argv[++i]);
      if (!Number.isFinite(v) || v < 0) throw new Error("--threshold requires a non-negative number");
      args.thresholdDays = v;
    } else if (a.startsWith("--threshold=")) {
      const v = Number(a.slice("--threshold=".length));
      if (!Number.isFinite(v) || v < 0) throw new Error("--threshold requires a non-negative number");
      args.thresholdDays = v;
    } else if (a.startsWith("-")) throw new Error(`Unknown option: ${a}`);
    else positional.push(a);
  }
  args.command = positional[0];
  args.vault = positional[1];
  return args;
}

export async function run(argv: string[]): Promise<number> {
  let args: CliArgs;
  try {
    args = parseArgs(argv);
  } catch (e) {
    console.error(`Error: ${(e as Error).message}\n\n${USAGE}`);
    return 2;
  }
  if (args.help || !args.command) {
    console.log(USAGE);
    return args.help ? 0 : 2;
  }
  if (args.command !== "scan") {
    console.error(`Error: unknown command "${args.command}"\n\n${USAGE}`);
    return 2;
  }
  if (!args.vault) {
    console.error("Error: scan requires a vault path\n\n" + USAGE);
    return 2;
  }
  try {
    const analysis = await analyzeVault(args.vault, { thresholdDays: args.thresholdDays });
    if (args.format === "json") {
      console.log(reportToJson(analysis.report));
    } else {
      console.log(reportToMarkdown(analysis.report));
    }
    return 0;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`Error: ${msg}`);
    return 1;
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  run(process.argv.slice(2)).then(code => process.exit(code));
}
