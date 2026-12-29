import { readFile } from "node:fs/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  auditBackup,
  checkPlcIo,
  diffBackups,
  inspectBackup,
  parseBackup,
  parsePlcIoCsv,
  traceSignal
} from "@kawasaki-as/core";

function jsonResult(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }]
  };
}

function errorResult(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [{ type: "text" as const, text: `Error: ${message}` }]
  };
}

async function loadBackup(filePath: string) {
  const content = await readFile(filePath, "utf8");
  return parseBackup(content);
}

export function createKawasakiMcpServer(): McpServer {
  const server = new McpServer({
    name: "kawasaki-as-mcp",
    version: "0.1.0"
  });

  server.registerTool(
    "inspect_backup",
    {
      title: "Inspect Kawasaki AS Backup",
      description:
        "Inspect a monolithic Kawasaki .as backup file and return controller metadata, line ending, section inventory, program summaries, and counts without dumping thousands of lines.",
      inputSchema: {
        filePath: z.string().describe("Absolute or relative path to the .as backup file")
      }
    },
    async ({ filePath }) => {
      try {
        const parsed = await loadBackup(filePath);
        return jsonResult(inspectBackup(parsed));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "get_program_source",
    {
      title: "Get Program Source",
      description:
        "Read a single .PROGRAM section with original backup line numbers so you can examine AS logic without loading the entire backup.",
      inputSchema: {
        filePath: z.string().describe("Path to the .as backup file"),
        programName: z.string().describe("Name of the .PROGRAM to extract (case-insensitive)")
      }
    },
    async ({ filePath, programName }) => {
      try {
        const parsed = await loadBackup(filePath);
        const prog = parsed.programs.find(
          (p) => p.name.toLowerCase() === programName.trim().toLowerCase()
        );
        if (!prog) {
          const available = parsed.programs.map((p) => p.name).join(", ");
          return errorResult(
            new Error(`Program '${programName}' not found. Available programs: ${available}`)
          );
        }
        return jsonResult({
          name: prog.name,
          params: prog.params,
          isPcProgram: prog.isPcProgram,
          startLineNumber: prog.startLineNumber,
          endLineNumber: prog.endLineNumber,
          lines: prog.lines.map((text, idx) => ({
            lineNumber: prog.startLineNumber + 1 + idx,
            text
          }))
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "trace_signal",
    {
      title: "Trace Signal Usage",
      description:
        "Trace a signal number (e.g. '1017', 'WX1001', 'OX1') or search .SIG_COMMENT text across all programs, BITS(start, width) ranges, and IFP interface panel references.",
      inputSchema: {
        filePath: z.string().describe("Path to the .as backup file"),
        query: z.string().describe("Signal number, OX/WX/INT token, or comment search text")
      }
    },
    async ({ filePath, query }) => {
      try {
        const parsed = await loadBackup(filePath);
        return jsonResult(traceSignal(parsed, query));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "audit_program",
    {
      title: "Audit Kawasaki AS Backup",
      description:
        "Run static AS linter rules (AS001-AS011): broken CALL/GOTO, PC loops without TWAIT, out-of-range/overlapping/uncommented signals, unused/undefined points and vars, BASE/TOOL inconsistencies, and uncalled programs.",
      inputSchema: {
        filePath: z.string().describe("Path to the .as backup file"),
        programName: z.string().optional().describe("Optional single program name to filter diagnostics"),
        minSeverity: z.enum(["error", "warning", "info"]).optional().describe("Minimum severity to return"),
        maxOutputs: z.number().int().positive().optional().describe("Override max output signal count"),
        maxInputs: z.number().int().positive().optional().describe("Override max input signal count"),
        maxInternals: z.number().int().positive().optional().describe("Override max internal signal count")
      }
    },
    async ({ filePath, programName, minSeverity, maxOutputs, maxInputs, maxInternals }) => {
      try {
        const parsed = await loadBackup(filePath);
        return jsonResult(
          auditBackup(parsed, {
            programName,
            minSeverity,
            signalLimits: { maxOutputs, maxInputs, maxInternals }
          })
        );
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "diff_points",
    {
      title: "Diff Robot Points & Joints",
      description:
        "Compare .TRANS Cartesian points (Euclidean Δmm and orientation Δdeg) and .JOINTS poses between two .as backups, with optional noise threshold filters.",
      inputSchema: {
        oldFilePath: z.string().describe("Path to baseline .as backup"),
        newFilePath: z.string().describe("Path to updated .as backup"),
        minMm: z.number().nonnegative().optional().describe("Minimum Euclidean Δmm threshold"),
        minDeg: z.number().nonnegative().optional().describe("Minimum orientation/joint Δdeg threshold")
      }
    },
    async ({ oldFilePath, newFilePath, minMm, minDeg }) => {
      try {
        const [oldBackup, newBackup] = await Promise.all([
          loadBackup(oldFilePath),
          loadBackup(newFilePath)
        ]);
        const diff = diffBackups(oldBackup, newBackup, {
          minMm,
          minDeg,
          includePrograms: false,
          includeSignals: false,
          includeVariables: false
        });
        return jsonResult({ trans: diff.trans, joints: diff.joints });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "diff_backups",
    {
      title: "Full Commissioning Backup Diff",
      description:
        "Compare two .as backups across .TRANS points, .JOINTS poses, signal comments/usage, variables (.REALS/.STRINGS), and .PROGRAM line diff hunks.",
      inputSchema: {
        oldFilePath: z.string().describe("Path to baseline .as backup"),
        newFilePath: z.string().describe("Path to updated .as backup"),
        minMm: z.number().nonnegative().optional().describe("Minimum Euclidean Δmm threshold"),
        minDeg: z.number().nonnegative().optional().describe("Minimum angle Δdeg threshold"),
        includePrograms: z.boolean().optional().describe("Include .PROGRAM diffs (default true)"),
        includeSignals: z.boolean().optional().describe("Include signal diffs (default true)"),
        includeVariables: z.boolean().optional().describe("Include variable diffs (default true)")
      }
    },
    async ({ oldFilePath, newFilePath, minMm, minDeg, includePrograms, includeSignals, includeVariables }) => {
      try {
        const [oldBackup, newBackup] = await Promise.all([
          loadBackup(oldFilePath),
          loadBackup(newFilePath)
        ]);
        return jsonResult(
          diffBackups(oldBackup, newBackup, {
            minMm,
            minDeg,
            includePrograms,
            includeSignals,
            includeVariables
          })
        );
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "check_plc_io",
    {
      title: "Cross-Check PLC I/O Against AS Backup",
      description:
        "Cross-check a PLC I/O signal table (CSV/TSV from TIA Portal, Rockwell, Sysmac, or generic) against a Kawasaki .as backup for direction mismatches, BITS width mismatches, missing signals, and comment discrepancies.",
      inputSchema: {
        backupPath: z.string().describe("Path to the .as backup file"),
        plcCsvPath: z.string().optional().describe("Path to the PLC I/O CSV/TSV file"),
        plcCsvContent: z.string().optional().describe("Inline PLC I/O CSV/TSV content (used if plcCsvPath is omitted)")
      }
    },
    async ({ backupPath, plcCsvPath, plcCsvContent }) => {
      try {
        if (!plcCsvPath && !plcCsvContent) {
          return errorResult(new Error("Provide either 'plcCsvPath' or 'plcCsvContent'."));
        }
        const parsed = await loadBackup(backupPath);
        const csvRaw = plcCsvPath ? await readFile(plcCsvPath, "utf8") : plcCsvContent!;
        const rows = parsePlcIoCsv(csvRaw);
        return jsonResult(checkPlcIo(parsed, rows));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  return server;
}
