import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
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
  buildManualSnippets,
  detectAiClientsAsync,
  registerMcpClients
} from "./mcp-config.js";
import { renderStudioHtml } from "./ui.js";

const execFileAsync = promisify(execFile);
const MAX_BODY_BYTES = 25 * 1024 * 1024;

const DEMO_FILES: Record<string, { file: string; label: string; mime: string }> = {
  day1: { file: "e_series_day1.as", label: "e_series_day1.as", mime: "text/plain" },
  day2: { file: "e_series_day2.as", label: "e_series_day2.as", mime: "text/plain" },
  buggy: { file: "f_series_buggy.as", label: "f_series_buggy.as", mime: "text/plain" },
  plc: { file: "plc_io_tia.csv", label: "plc_io_tia.csv", mime: "text/csv" }
};

export interface StudioServerOptions {
  port?: number;
  repoRoot?: string;
  initialTab?: string;
}

export interface StudioServerHandle {
  server: http.Server;
  url: string;
  port: number;
  token: string;
  close: () => Promise<void>;
}

function defaultRepoRoot(): string {
  // packages/studio/dist/server.js -> repo root
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(body);
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new Error("Request body exceeds 25 MB limit.");
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text.trim()) return {};
  return JSON.parse(text) as Record<string, unknown>;
}

async function openWindowsDialog(mode: string, filter?: string): Promise<{ path?: string; cancelled?: boolean; unsupported?: boolean }> {
  if (process.platform !== "win32") {
    return { unsupported: true };
  }
  const safeFilter = (filter || "Kawasaki AS Backup (*.as)|*.as|CSV Files (*.csv;*.tsv)|*.csv;*.tsv|All Files (*.*)|*.*").replace(/'/g, "''");
  let psScript: string;
  if (mode === "folder") {
    psScript = [
      "Add-Type -AssemblyName System.Windows.Forms;",
      "$d = New-Object System.Windows.Forms.FolderBrowserDialog;",
      "$d.ShowNewFolderButton = $true;",
      "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.SelectedPath }"
    ].join(" ");
  } else if (mode === "saveFile") {
    psScript = [
      "Add-Type -AssemblyName System.Windows.Forms;",
      "$d = New-Object System.Windows.Forms.SaveFileDialog;",
      `$d.Filter = '${safeFilter}';`,
      "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.FileName }"
    ].join(" ");
  } else {
    psScript = [
      "Add-Type -AssemblyName System.Windows.Forms;",
      "$d = New-Object System.Windows.Forms.OpenFileDialog;",
      `$d.Filter = '${safeFilter}';`,
      "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.FileName }"
    ].join(" ");
  }
  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-STA", "-Command", psScript],
    { windowsHide: true }
  );
  const selected = stdout.trim();
  return selected ? { path: selected } : { cancelled: true };
}

export async function startStudioServer(options?: StudioServerOptions): Promise<StudioServerHandle> {
  const repoRoot = options?.repoRoot ?? defaultRepoRoot();
  const mcpEntryPath = path.join(repoRoot, "packages", "mcp", "dist", "index.js");
  const cliEntryPath = path.join(repoRoot, "packages", "cli", "dist", "index.js");
  const fixturesDir = path.join(repoRoot, "fixtures");
  const token = randomBytes(32).toString("hex");
  const initialTab = options?.initialTab ?? "setup";

  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
      const pathname = reqUrl.pathname;
      const method = (req.method ?? "GET").toUpperCase();

      // Serve single-page app
      if (method === "GET" && (pathname === "/" || pathname === "/index.html")) {
        const html = renderStudioHtml({ token, initialTab });
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff"
        });
        res.end(html);
        return;
      }

      // System check & AI client detection
      if (method === "GET" && pathname === "/api/system") {
        const clients = await detectAiClientsAsync();
        const manualSnippets = buildManualSnippets(mcpEntryPath);
        sendJson(res, 200, {
          version: "0.1.0",
          nodeVersion: process.version,
          platform: process.platform,
          repoRoot,
          mcpEntryPath,
          mcpBuilt: existsSync(mcpEntryPath),
          cliBuilt: existsSync(cliEntryPath),
          fixturesAvailable: existsSync(path.join(fixturesDir, "e_series_day1.as")),
          clients,
          manualSnippets
        });
        return;
      }

      // Built-in synthetic demos
      if (method === "GET" && pathname.startsWith("/api/demo/")) {
        const kind = pathname.slice("/api/demo/".length);
        const spec = DEMO_FILES[kind];
        if (!spec) {
          sendJson(res, 404, { error: `Unknown demo fixture: ${kind}` });
          return;
        }
        const fullPath = path.join(fixturesDir, spec.file);
        const content = await readFile(fullPath, "utf8");
        sendJson(res, 200, { fileName: spec.label, content });
        return;
      }

      // Require CSRF session token on all mutating / analysis POST routes
      if (method === "POST" && pathname.startsWith("/api/")) {
        const headerToken = req.headers["x-kawasaki-token"];
        if (headerToken !== token) {
          sendJson(res, 403, { error: "Invalid or missing session token." });
          return;
        }

        const body = await readJsonBody(req);

        if (pathname === "/api/setup/register") {
          const clientIds = Array.isArray(body.clientIds)
            ? body.clientIds.filter((x): x is string => typeof x === "string")
            : [];
          const results = await registerMcpClients(clientIds, mcpEntryPath);
          const clients = await detectAiClientsAsync();
          sendJson(res, 200, { results, clients });
          return;
        }

        if (pathname === "/api/inspect") {
          const content = String(body.content ?? "");
          const parsed = parseBackup(content);
          sendJson(res, 200, {
            summary: inspectBackup(parsed),
            fileName: typeof body.fileName === "string" ? body.fileName : undefined
          });
          return;
        }

        if (pathname === "/api/program") {
          const content = String(body.content ?? "");
          const programName = String(body.programName ?? "");
          const parsed = parseBackup(content);
          const prog = parsed.programs.find(
            (p) => p.name.toLowerCase() === programName.trim().toLowerCase()
          );
          if (!prog) {
            sendJson(res, 404, { error: `Program '${programName}' not found.` });
            return;
          }
          sendJson(res, 200, {
            name: prog.name,
            params: prog.params,
            isPcProgram: prog.isPcProgram,
            isLocalProgram: prog.isLocalProgram,
            isProtected: prog.isProtected,
            startLineNumber: prog.startLineNumber,
            endLineNumber: prog.endLineNumber,
            lines: prog.lines.map((text, idx) => ({
              lineNumber: prog.startLineNumber + 1 + idx,
              text
            }))
          });
          return;
        }

        if (pathname === "/api/diff") {
          const oldContent = String(body.oldContent ?? "");
          const newContent = String(body.newContent ?? "");
          const minMm = typeof body.minMm === "number" ? body.minMm : Number.parseFloat(String(body.minMm ?? "0")) || 0;
          const minDeg = typeof body.minDeg === "number" ? body.minDeg : Number.parseFloat(String(body.minDeg ?? "0")) || 0;
          const diff = diffBackups(parseBackup(oldContent), parseBackup(newContent), { minMm, minDeg });
          sendJson(res, 200, diff);
          return;
        }

        if (pathname === "/api/audit") {
          const content = String(body.content ?? "");
          const programName = typeof body.programName === "string" && body.programName.trim() ? body.programName.trim() : undefined;
          const rawSev = String(body.minSeverity ?? "info");
          const minSeverity: DiagnosticSeverity =
            rawSev === "error" || rawSev === "warning" || rawSev === "info" ? rawSev : "info";
          const parsed = parseBackup(content);
          const result = auditBackup(parsed, {
            programName,
            minSeverity,
            signalLimits: {
              maxOutputs: typeof body.maxOutputs === "number" && body.maxOutputs > 0 ? body.maxOutputs : undefined,
              maxInputs: typeof body.maxInputs === "number" && body.maxInputs > 0 ? body.maxInputs : undefined,
              maxInternals: typeof body.maxInternals === "number" && body.maxInternals > 0 ? body.maxInternals : undefined
            }
          });
          sendJson(res, 200, result);
          return;
        }

        if (pathname === "/api/trace") {
          const content = String(body.content ?? "");
          const query = String(body.query ?? "");
          const parsed = parseBackup(content);
          sendJson(res, 200, traceSignal(parsed, query));
          return;
        }

        if (pathname === "/api/check-plc") {
          const backupContent = String(body.backupContent ?? "");
          const csvContent = String(body.csvContent ?? "");
          const parsed = parseBackup(backupContent);
          const rows = parsePlcIoCsv(csvContent);
          sendJson(res, 200, checkPlcIo(parsed, rows));
          return;
        }

        if (pathname === "/api/split") {
          const backupPath = String(body.backupPath ?? "").trim();
          const outDir = String(body.outDir ?? "").trim();
          if (!backupPath || !outDir) {
            sendJson(res, 400, { error: "Both backupPath and outDir are required." });
            return;
          }
          const verify = body.verify !== false;
          const result = await splitBackupToDir(backupPath, outDir, { verify });
          sendJson(res, 200, result);
          return;
        }

        if (pathname === "/api/merge") {
          const dirPath = String(body.dirPath ?? "").trim();
          const outFilePath = String(body.outFilePath ?? "").trim();
          if (!dirPath || !outFilePath) {
            sendJson(res, 400, { error: "Both dirPath and outFilePath are required." });
            return;
          }
          const result = await mergeBackupFromDir(dirPath, outFilePath);
          sendJson(res, 200, result);
          return;
        }

        if (pathname === "/api/browse") {
          const mode = String(body.mode ?? "openFile");
          const filter = typeof body.filter === "string" ? body.filter : undefined;
          const result = await openWindowsDialog(mode, filter);
          sendJson(res, 200, result);
          return;
        }

        sendJson(res, 404, { error: `Unknown API route: ${pathname}` });
        return;
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      sendJson(res, 500, { error: message });
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(options?.port ?? 0, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolve();
    });
  });

  const addr = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${addr.port}`;

  return {
    server,
    url,
    port: addr.port,
    token,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      })
  };
}
