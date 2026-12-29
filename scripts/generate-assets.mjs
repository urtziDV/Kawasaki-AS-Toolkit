#!/usr/bin/env node
import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cliBin = path.join(rootDir, "packages", "cli", "dist", "index.js");
const fixturesDir = path.join(rootDir, "fixtures");
const assetsDir = path.join(rootDir, "docs", "assets");

function escapeXml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function runCli(args) {
  try {
    const { stdout } = await execFileAsync(process.execPath, [cliBin, ...args]);
    return stdout.trimEnd();
  } catch (err) {
    return (err.stdout ?? err.message ?? "").trimEnd();
  }
}

function classifyLineColor(line, mode) {
  const t = line.trim();
  if (t.startsWith("$ ")) return { color: "#7DD3FC", weight: "600" };
  if (/^\[ERROR\]/.test(t)) return { color: "#F87171", weight: "600" };
  if (/^\[WARN\]/.test(t)) return { color: "#FBBF24", weight: "600" };
  if (/^\[INFO\]/.test(t)) return { color: "#38BDF8", weight: "400" };
  if (/^\s*\[PC \]/.test(line)) return { color: "#34D399", weight: "600" };
  if (/^\s*\[AS \]/.test(line)) return { color: "#A5B4FC", weight: "400" };
  if (/^\s*\[\+\]/.test(line) || /^\s*\+ L\d+:/.test(line)) return { color: "#4ADE80", weight: "500" };
  if (/^\s*\[-\]/.test(line) || /^\s*- L\d+:/.test(line)) return { color: "#F87171", weight: "500" };
  if (/^\s*\[~\]/.test(line)) return { color: "#FBBF24", weight: "500" };
  if (/^={4,}$/.test(t)) return { color: "#334155", weight: "400" };
  if (
    t.startsWith("Kawasaki AS ") ||
    t.startsWith("PLC <-> Kawasaki") ||
    t.startsWith("Audit Result:") ||
    t.startsWith("Signal Trace for")
  ) {
    return { color: "#5EEAD4", weight: "700" };
  }
  if (/^(\.TRANS|\.JOINTS|Signals:|Variables:|Programs:|Counts:)/.test(t)) {
    return { color: "#E2E8F0", weight: "600" };
  }
  if (mode === "plc" && /^(Direction mismatches|BITS width mismatches):\s*[1-9]/.test(t)) {
    return { color: "#F87171", weight: "600" };
  }
  if (mode === "plc" && /^Matches:/.test(t)) {
    return { color: "#4ADE80", weight: "600" };
  }
  if (/^\s*\[(READ|WRITE|WAIT|BITS_READ|BITS_WRITE|IFP)/.test(line)) {
    return { color: "#38BDF8", weight: "400" };
  }
  return { color: "#CBD5E1", weight: "400" };
}

function renderTerminalSvg({ title, lines, mode, width = 920 }) {
  const fontSize = 13;
  const lineHeight = 20;
  const headerH = 40;
  const padX = 22;
  const padY = 18;
  const height = headerH + padY * 2 + lines.length * lineHeight;

  const tspans = lines
    .map((raw, idx) => {
      const y = headerH + padY + fontSize + idx * lineHeight;
      const { color, weight } = classifyLineColor(raw, mode);
      const safe = escapeXml(raw.length > 0 ? raw : " ");
      return `  <text x="${padX}" y="${y}" fill="${color}" font-weight="${weight}" xml:space="preserve">${safe}</text>`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#0B1120"/>
    </linearGradient>
    <filter id="shadow" x="-2%" y="-2%" width="104%" height="106%">
      <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#000000" flood-opacity="0.45"/>
    </filter>
  </defs>
  <rect x="0" y="0" width="${width}" height="${height}" rx="12" fill="url(#bg)" stroke="#1E293B" stroke-width="1.5"/>
  <rect x="0" y="0" width="${width}" height="${headerH}" rx="12" fill="#111827"/>
  <rect x="0" y="${headerH - 12}" width="${width}" height="12" fill="#111827"/>
  <line x1="0" y1="${headerH}" x2="${width}" y2="${headerH}" stroke="#1E293B" stroke-width="1"/>
  <circle cx="20" cy="20" r="6" fill="#EF4444"/>
  <circle cx="40" cy="20" r="6" fill="#F59E0B"/>
  <circle cx="60" cy="20" r="6" fill="#10B981"/>
  <text x="${width / 2}" y="25" text-anchor="middle" fill="#94A3B8" font-family="ui-sans-serif, -apple-system, Segoe UI, Roboto, sans-serif" font-size="12.5" font-weight="600">${escapeXml(title)}</text>
  <g font-family="JetBrains Mono, Cascadia Mono, Fira Code, Consolas, ui-monospace, monospace" font-size="${fontSize}">
${tspans}
  </g>
</svg>
`;
}

function renderArchitectureSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="400" viewBox="0 0 1000 400" role="img" aria-label="Kawasaki AS Toolkit Architecture">
  <defs>
    <linearGradient id="archBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0B1220"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8"/>
    </marker>
    <marker id="arrowDash" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B"/>
    </marker>
    <style>
      .t-title { font: 700 15px ui-sans-serif, -apple-system, Segoe UI, sans-serif; fill: #F8FAFC; }
      .t-sub { font: 500 11.5px ui-sans-serif, -apple-system, Segoe UI, sans-serif; fill: #94A3B8; }
      .t-chip { font: 600 11px JetBrains Mono, Consolas, monospace; fill: #E2E8F0; }
      .t-lbl { font: 600 10.5px ui-sans-serif, -apple-system, Segoe UI, sans-serif; fill: #5EEAD4; letter-spacing: 0.08em; }
    </style>
  </defs>

  <rect width="1000" height="400" rx="14" fill="url(#archBg)" stroke="#1E293B" stroke-width="1.5"/>
  <text x="28" y="34" class="t-lbl">KAWASAKI AS TOOLKIT — MONOREPO ARCHITECTURE (V0.1.0)</text>

  <!-- Inputs column -->
  <rect x="28" y="64" width="180" height="72" rx="10" fill="#111C31" stroke="#334155" stroke-width="1.5"/>
  <text x="44" y="92" class="t-title">.as Backups</text>
  <text x="44" y="112" class="t-sub">E / F controllers · K-ROSET</text>
  <text x="44" y="126" class="t-sub">CRLF &amp; LF lossless IR</text>

  <rect x="28" y="156" width="180" height="72" rx="10" fill="#111C31" stroke="#334155" stroke-width="1.5"/>
  <text x="44" y="184" class="t-title">PLC I/O Tables</text>
  <text x="44" y="204" class="t-sub">CSV / TSV exports</text>
  <text x="44" y="218" class="t-sub">TIA · Rockwell · Sysmac</text>

  <!-- Planned Block 2 -->
  <rect x="28" y="268" width="180" height="96" rx="10" fill="#0F172A" stroke="#475569" stroke-width="1.5" stroke-dasharray="6 4"/>
  <text x="44" y="295" class="t-lbl" style="fill:#94A3B8">PLANNED · BLOCK 2</text>
  <text x="44" y="317" class="t-title" style="fill:#CBD5E1">packages/online</text>
  <text x="44" y="336" class="t-sub">E/F TCP/IP Read-Only</text>
  <text x="44" y="351" class="t-sub">STATUS · WHERE · IO · ERR</text>

  <!-- Core column -->
  <rect x="260" y="64" width="240" height="220" rx="12" fill="#0E2232" stroke="#00D1B2" stroke-width="2"/>
  <text x="278" y="92" class="t-lbl">ZERO RUNTIME DEPS</text>
  <text x="278" y="116" class="t-title">@kawasaki-as/core</text>
  <rect x="278" y="132" width="98" height="28" rx="6" fill="#112A3E" stroke="#1E4B68"/>
  <text x="327" y="150" text-anchor="middle" class="t-chip">Parser</text>
  <rect x="386" y="132" width="96" height="28" rx="6" fill="#112A3E" stroke="#1E4B68"/>
  <text x="434" y="150" text-anchor="middle" class="t-chip">Splitter</text>
  <rect x="278" y="169" width="98" height="28" rx="6" fill="#112A3E" stroke="#1E4B68"/>
  <text x="327" y="187" text-anchor="middle" class="t-chip">Diff Δmm/°</text>
  <rect x="386" y="169" width="96" height="28" rx="6" fill="#112A3E" stroke="#1E4B68"/>
  <text x="434" y="187" text-anchor="middle" class="t-chip">Linter</text>
  <rect x="278" y="206" width="98" height="28" rx="6" fill="#112A3E" stroke="#1E4B68"/>
  <text x="327" y="224" text-anchor="middle" class="t-chip">Tracer</text>
  <rect x="386" y="206" width="96" height="28" rx="6" fill="#112A3E" stroke="#1E4B68"/>
  <text x="434" y="224" text-anchor="middle" class="t-chip">PLC Check</text>
  <text x="278" y="264" class="t-sub">AS001–AS011 · SHA-256 manifest</text>

  <!-- Planned Block 3 -->
  <rect x="260" y="302" width="240" height="62" rx="10" fill="#0F172A" stroke="#475569" stroke-width="1.5" stroke-dasharray="6 4"/>
  <text x="278" y="326" class="t-lbl" style="fill:#94A3B8">PLANNED · BLOCK 3</text>
  <text x="278" y="347" class="t-sub">packages/alarms — Community E/W/D/P KB</text>

  <!-- Surfaces column -->
  <rect x="556" y="64" width="185" height="92" rx="10" fill="#111C31" stroke="#38BDF8" stroke-width="1.8"/>
  <text x="572" y="92" class="t-title">@kawasaki-as/cli</text>
  <text x="572" y="112" class="t-sub">kawasaki-as &lt;cmd&gt;</text>
  <text x="572" y="128" class="t-sub">inspect · split · merge</text>
  <text x="572" y="143" class="t-sub">diff · audit · trace · --json</text>

  <rect x="556" y="178" width="185" height="106" rx="10" fill="#111C31" stroke="#10B981" stroke-width="1.8"/>
  <text x="572" y="206" class="t-title">@kawasaki-as/mcp</text>
  <text x="572" y="226" class="t-sub">stdio JSON-RPC server</text>
  <text x="572" y="244" class="t-chip" style="fill:#6EE7B7">7 structured tools</text>
  <text x="572" y="264" class="t-sub">100% offline · read-only</text>

  <!-- Outputs / Consumers column -->
  <rect x="792" y="64" width="180" height="92" rx="10" fill="#111C31" stroke="#334155" stroke-width="1.5"/>
  <text x="808" y="92" class="t-title">Git &amp; CI/CD</text>
  <text x="808" y="112" class="t-sub">PR diffs per .PROGRAM</text>
  <text x="808" y="128" class="t-sub">Merge back to K-ROSET</text>
  <text x="808" y="143" class="t-sub">Exit-code audit gates</text>

  <rect x="792" y="178" width="180" height="106" rx="10" fill="#111C31" stroke="#334155" stroke-width="1.5"/>
  <text x="808" y="206" class="t-title">AI Assistants</text>
  <text x="808" y="226" class="t-sub">Antigravity · Claude</text>
  <text x="808" y="242" class="t-sub">Cursor · Windsurf · Cline</text>
  <text x="808" y="258" class="t-sub">Codex · Gemini CLI</text>

  <rect x="556" y="302" width="416" height="62" rx="10" fill="#131B2E" stroke="#334155" stroke-width="1.2"/>
  <text x="574" y="328" class="t-lbl" style="fill:#93C5FD">EDITOR COMPANION (NOT DUPLICATED)</text>
  <text x="574" y="348" class="t-sub">dRamosCode/kawasaki-as-vscode-extension — Syntax, snippets, formatter &amp; outline</text>

  <!-- Arrows -->
  <path d="M 208 100 L 254 140" stroke="#38BDF8" stroke-width="1.8" fill="none" marker-end="url(#arrow)"/>
  <path d="M 208 192 L 254 192" stroke="#38BDF8" stroke-width="1.8" fill="none" marker-end="url(#arrow)"/>
  <path d="M 500 130 L 550 110" stroke="#38BDF8" stroke-width="1.8" fill="none" marker-end="url(#arrow)"/>
  <path d="M 500 220 L 550 228" stroke="#38BDF8" stroke-width="1.8" fill="none" marker-end="url(#arrow)"/>
  <path d="M 741 110 L 786 110" stroke="#38BDF8" stroke-width="1.8" fill="none" marker-end="url(#arrow)"/>
  <path d="M 741 231 L 786 231" stroke="#38BDF8" stroke-width="1.8" fill="none" marker-end="url(#arrow)"/>
  <path d="M 208 316 L 254 265" stroke="#64748B" stroke-width="1.5" stroke-dasharray="5 4" fill="none" marker-end="url(#arrowDash)"/>
</svg>
`;
}

async function main() {
  await mkdir(assetsDir, { recursive: true });

  const day1 = path.join(fixturesDir, "e_series_day1.as");
  const day2 = path.join(fixturesDir, "e_series_day2.as");
  const buggy = path.join(fixturesDir, "f_series_buggy.as");
  const plcCsv = path.join(fixturesDir, "plc_io_tia.csv");

  const [inspectOut, traceOut, diffOut, auditOut, plcOut] = await Promise.all([
    runCli(["inspect", day1]),
    runCli(["trace", day1, "1020"]),
    runCli(["diff", day1, day2]),
    runCli(["audit", buggy]),
    runCli(["check-plc", day1, plcCsv])
  ]);

  const files = [
    {
      name: "screen-inspect-trace.svg",
      content: renderTerminalSvg({
        title: "kawasaki-as — inspect & trace (e_series_day1.as)",
        mode: "inspect",
        width: 920,
        lines: [
          "$ kawasaki-as inspect fixtures/e_series_day1.as",
          ...inspectOut.split(/\r?\n/),
          "",
          "$ kawasaki-as trace fixtures/e_series_day1.as 1020",
          ...traceOut.split(/\r?\n/)
        ]
      })
    },
    {
      name: "screen-diff.svg",
      content: renderTerminalSvg({
        title: "kawasaki-as — commissioning diff (day1 → day2)",
        mode: "diff",
        width: 980,
        lines: [
          "$ kawasaki-as diff fixtures/e_series_day1.as fixtures/e_series_day2.as",
          ...diffOut.split(/\r?\n/)
        ]
      })
    },
    {
      name: "screen-audit.svg",
      content: renderTerminalSvg({
        title: "kawasaki-as — static AS linter (f_series_buggy.as)",
        mode: "audit",
        width: 1020,
        lines: [
          "$ kawasaki-as audit fixtures/f_series_buggy.as",
          ...auditOut.split(/\r?\n/),
          "",
          "exit code: 1"
        ]
      })
    },
    {
      name: "screen-plc-check.svg",
      content: renderTerminalSvg({
        title: "kawasaki-as — PLC ↔ Kawasaki I/O cross-check",
        mode: "plc",
        width: 980,
        lines: [
          "$ kawasaki-as check-plc fixtures/e_series_day1.as fixtures/plc_io_tia.csv",
          ...plcOut.split(/\r?\n/),
          "",
          "exit code: 1"
        ]
      })
    },
    {
      name: "architecture.svg",
      content: renderArchitectureSvg()
    }
  ];

  await Promise.all(
    files.map((f) => writeFile(path.join(assetsDir, f.name), f.content, "utf8"))
  );
  console.log(`Generated ${files.length} SVG assets in docs/assets/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
