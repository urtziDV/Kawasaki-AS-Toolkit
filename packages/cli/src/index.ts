#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { Command } from "commander";
import {
  auditBackup,
  checkPlcIo,
  diffBackups,
  inspectBackup,
  mergeBackupFromDir,
  parseBackup,
  parsePlcIoCsv,
  splitBackupToDir,
  traceSignal
} from "@kawasaki-as/core";
import type { DiagnosticSeverity } from "@kawasaki-as/core";
import {
  formatAudit,
  formatDiff,
  formatInspect,
  formatMerge,
  formatPlcCheck,
  formatSplit,
  formatTrace
} from "./formatters.js";

const program = new Command();

program
  .name("kawasaki-as")
  .description("Offline-first toolkit for Kawasaki AS robot backup files (.as)")
  .version("0.1.0");

program
  .command("inspect <backup>")
  .description("Inspect a Kawasaki .as backup and summarize metadata, sections, and programs")
  .option("--json", "Output JSON")
  .action(async (backupPath: string, opts: { json?: boolean }) => {
    const content = await readFile(backupPath, "utf8");
    const parsed = parseBackup(content);
    const summary = inspectBackup(parsed);
    console.log(opts.json ? JSON.stringify(summary, null, 2) : formatInspect(summary));
  });

program
  .command("split <backup>")
  .description("Split a monolithic .as backup into a Git-friendly folder structure")
  .requiredOption("-o, --out <dir>", "Output directory")
  .option("--verify", "Verify lossless SHA-256 round-trip before writing")
  .option("--json", "Output JSON")
  .action(async (backupPath: string, opts: { out: string; verify?: boolean; json?: boolean }) => {
    const result = await splitBackupToDir(backupPath, opts.out, { verify: opts.verify });
    console.log(opts.json ? JSON.stringify(result, null, 2) : formatSplit(result));
  });

program
  .command("merge <dir>")
  .description("Reassemble a split directory back into a single .as backup file")
  .requiredOption("-o, --out <file>", "Output .as file path")
  .option("--json", "Output JSON")
  .action(async (dirPath: string, opts: { out: string; json?: boolean }) => {
    const result = await mergeBackupFromDir(dirPath, opts.out);
    console.log(opts.json ? JSON.stringify(result, null, 2) : formatMerge(result));
  });

program
  .command("diff <oldBackup> <newBackup>")
  .description("Compare two .as backups with geometric point deltas, signals, variables, and code hunks")
  .option("--points-only", "Only show .TRANS and .JOINTS changes")
  .option("--min-mm <number>", "Minimum Euclidean distance delta in mm", (v) => Number.parseFloat(v), 0)
  .option("--min-deg <number>", "Minimum angle delta in degrees", (v) => Number.parseFloat(v), 0)
  .option("--json", "Output JSON")
  .action(
    async (
      oldPath: string,
      newPath: string,
      opts: { pointsOnly?: boolean; minMm: number; minDeg: number; json?: boolean }
    ) => {
      const [oldRaw, newRaw] = await Promise.all([readFile(oldPath, "utf8"), readFile(newPath, "utf8")]);
      const diff = diffBackups(parseBackup(oldRaw), parseBackup(newRaw), {
        minMm: opts.minMm,
        minDeg: opts.minDeg,
        includePrograms: !opts.pointsOnly,
        includeSignals: !opts.pointsOnly,
        includeVariables: !opts.pointsOnly
      });
      console.log(opts.json ? JSON.stringify(diff, null, 2) : formatDiff(diff, Boolean(opts.pointsOnly)));
    }
  );

program
  .command("audit <backup>")
  .description("Run static AS linter rules (AS001-AS011) on a backup file")
  .option("--program <name>", "Audit only a single program")
  .option("--severity <level>", "Minimum severity: error | warning | info", "info")
  .option("--max-out <number>", "Override max output signals", (v) => Number.parseInt(v, 10))
  .option("--max-in <number>", "Override max input signals", (v) => Number.parseInt(v, 10))
  .option("--max-int <number>", "Override max internal signals", (v) => Number.parseInt(v, 10))
  .option("--no-fail", "Always exit 0 even when errors are reported")
  .option("--json", "Output JSON")
  .action(
    async (
      backupPath: string,
      opts: {
        program?: string;
        severity: string;
        maxOut?: number;
        maxIn?: number;
        maxInt?: number;
        fail: boolean;
        json?: boolean;
      }
    ) => {
      const content = await readFile(backupPath, "utf8");
      const parsed = parseBackup(content);
      const minSeverity = (
        opts.severity === "error" || opts.severity === "warning" || opts.severity === "info"
          ? opts.severity
          : "info"
      ) as DiagnosticSeverity;

      const result = auditBackup(parsed, {
        programName: opts.program,
        minSeverity,
        signalLimits: {
          maxOutputs: opts.maxOut,
          maxInputs: opts.maxIn,
          maxInternals: opts.maxInt
        }
      });
      console.log(opts.json ? JSON.stringify(result, null, 2) : formatAudit(result));
      if (opts.fail && result.counts.error > 0) {
        process.exitCode = 1;
      }
    }
  );

program
  .command("trace <backup> <query>")
  .description("Trace a signal number (e.g. 1017, WX1001) or search .SIG_COMMENT text")
  .option("--json", "Output JSON")
  .action(async (backupPath: string, query: string, opts: { json?: boolean }) => {
    const content = await readFile(backupPath, "utf8");
    const parsed = parseBackup(content);
    const result = traceSignal(parsed, query);
    console.log(opts.json ? JSON.stringify(result, null, 2) : formatTrace(result));
  });

program
  .command("check-plc <backup> <plcCsv>")
  .description("Cross-check a PLC I/O CSV export (TIA/Rockwell/Sysmac/generic) against a .as backup")
  .option("--json", "Output JSON")
  .action(async (backupPath: string, plcCsvPath: string, opts: { json?: boolean }) => {
    const [backupRaw, csvRaw] = await Promise.all([readFile(backupPath, "utf8"), readFile(plcCsvPath, "utf8")]);
    const parsed = parseBackup(backupRaw);
    const rows = parsePlcIoCsv(csvRaw);
    const result = checkPlcIo(parsed, rows);
    console.log(opts.json ? JSON.stringify(result, null, 2) : formatPlcCheck(result));
    if (result.directionMismatches.length > 0 || result.bitsMismatches.length > 0) {
      process.exitCode = 1;
    }
  });

program.parseAsync(process.argv).catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`Error: ${msg}`);
  process.exitCode = 1;
});
