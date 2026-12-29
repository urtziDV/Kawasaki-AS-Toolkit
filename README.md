<div align="center">

<img src="docs/assets/hero-banner.jpg" alt="Kawasaki AS Toolkit v0.1.0" width="100%" />

# Kawasaki AS Toolkit

**Offline-first CLI & MCP server for Kawasaki AS robot backups (`.as`) — lossless Git split/merge, geometric point diff (`mm` / `deg`), static AS linter, and PLC I/O cross-checker.**

**English** · [Español](README.es.md)

<p>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Version-v0.1.0-009999?style=for-the-badge" alt="Version v0.1.0" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge" alt="License MIT" /></a>
  <img src="https://img.shields.io/badge/Controllers-E--Series_%7C_F--Series-0F766E?style=for-the-badge" alt="Controllers E-Series and F-Series" />
  <img src="https://img.shields.io/badge/Languages-English_%7C_Español-3B82F6?style=for-the-badge" alt="English and Spanish" />
</p>

<p>
  <a href="https://github.com/urtziDV/Kawasaki-AS-Toolkit/actions/workflows/ci.yml"><img src="https://github.com/urtziDV/Kawasaki-AS-Toolkit/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/TypeScript-5.8+-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8+" />
  <img src="https://img.shields.io/badge/Node.js-20+_%7C_22+-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 20+ / 22+" />
  <img src="https://img.shields.io/badge/Protocol-MCP_(stdio)-8B5CF6?style=flat-square" alt="MCP stdio" />
  <img src="https://img.shields.io/badge/Mode-100%25_Offline-0EA5E9?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Core-Zero_Dependencies-14B8A6?style=flat-square" alt="Zero Dependencies Core" />
</p>

<p>
  <a href="#screenshots--cli-output">Screenshots</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#compatible-ai-clients--ides">AI Clients</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#mcp-tools-reference">MCP Tools</a> ·
  <a href="#static-audit-rules-as001as011">Audit Rules</a> ·
  <a href="#safety--offline-first-model">Safety</a> ·
  <a href="#tech-stack--languages">Tech Stack</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="#documentation-map">Docs</a>
</p>

</div>

---

> **Free, open-source, and 100% offline (`MIT`).** Zero network sockets, zero telemetry, zero plant-write risk in Block 1. Bring Git version control, commissioning diffs, static auditing, PLC I/O checks, and AI (MCP) workflows to your **Kawasaki AS** `.as` backups.

### Editor Companion

For editing Kawasaki AS code inside VS Code (syntax highlighting, snippets, auto-formatting, go-to-definition for programs/`GOTO`, and program outline), use **[dRamosCode/kawasaki-as-vscode-extension](https://github.com/dRamosCode/kawasaki-as-vscode-extension)**. `kawasaki-as-toolkit` intentionally does **not** duplicate editor features—it complements the extension with backup engineering, Git split/merge, commissioning diff, static auditing, PLC I/O verification, and MCP/AI diagnostics.

---

## Desktop Studio & 4-Step MCP Wizard

Real screenshots from the built-in zero-command desktop interface (`Kawasaki-AS-Toolkit.bat` and `setup-mcp.bat`). See the illustrated step-by-step guide in Spanish: **[docs/manual-mcp.es.md](docs/manual-mcp.es.md)**.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/studio-wizard-step1.png" alt="MCP Setup Wizard Step 1: System Check" width="100%" /><br />
      <sub><b>Step 1 — System Check:</b> Verifies Node.js, MCP/CLI builds &amp; demo fixtures automatically.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/studio-wizard-step3.png" alt="MCP Setup Wizard Step 3: AI Apps" width="100%" /><br />
      <sub><b>Step 3 — AI Apps:</b> Auto-detects 10 MCP clients and safely backs up existing configs as <code>.bak</code>.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/studio-inspect.png" alt="Desktop Studio Inspect and Code Viewer" width="100%" /><br />
      <sub><b>Inspect &amp; Code Viewer:</b> Drag-and-drop any <code>.as</code> backup, view specs &amp; browse syntax-highlighted programs.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/studio-audit.png" alt="Desktop Studio Static AS Auditor" width="100%" /><br />
      <sub><b>Interactive Static Auditor:</b> Filter <code>AS001</code>–<code>AS011</code> findings and click any row to jump to the exact line.</sub>
    </td>
  </tr>
</table>

## Screenshots & CLI Output

Real outputs generated directly from the built `kawasaki-as` CLI against the included synthetic E-series and F-series fixtures (`node scripts/generate-assets.mjs`):

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/screen-inspect-trace.svg" alt="kawasaki-as inspect and trace output" width="100%" /><br />
      <sub><b>Inspect &amp; Signal Trace:</b> Metadata, section inventory, PC detection, and tracing signal <code>1020</code> right inside <code>BITS(1017, 8)</code>.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screen-diff.svg" alt="kawasaki-as commissioning diff output" width="100%" /><br />
      <sub><b>Commissioning Diff:</b> Euclidean <code>Δmm</code> &amp; angular <code>Δdeg</code> for <code>.TRANS</code>, axis deltas for <code>.JOINTS</code>, signals, vars &amp; code hunks.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/screen-audit.svg" alt="kawasaki-as static linter audit output" width="100%" /><br />
      <sub><b>Static AS Auditor (<code>AS001</code>–<code>AS011</code>):</b> Catches broken <code>CALL</code>/<code>GOTO</code>, PC loops without <code>TWAIT</code>, input writes, overlapping <code>BITS</code> &amp; frame issues.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screen-plc-check.svg" alt="kawasaki-as PLC I/O cross-check output" width="100%" /><br />
      <sub><b>PLC ↔ Kawasaki I/O Check:</b> Flags direction mismatches, <code>BITS</code> width drift, unused PLC tags, and comment discrepancies.</sub>
    </td>
  </tr>
</table>

---

## Architecture

<p align="center">
  <img src="docs/assets/architecture.svg" alt="Kawasaki AS Toolkit Architecture Diagram" width="100%" />
</p>

### Lossless Git Workflow (`split` → commit → `merge`)

```text
cell_repo/
├── manifest.json            # Exact section order, CRLF/LF ending, gap lines & original SHA-256
├── system/                  # .ROBOTDATA1., .AUXDATA, .SYSDATA
├── signals/                 # .SIG_COMMENT
├── programs/                # One .as file per .PROGRAM (e.g. main.as, autostart.pc.as)
├── locations/               # trans.as, joints.as
├── variables/               # reals.as, strings.as, integers.as
└── interface_panel/         # .INTER_PANEL_D, .INTER_PANEL_TITLE, .INTER_PANEL_COLOR_D
```

1. Export a backup `.as` from the robot or K-ROSET and run `kawasaki-as split backup.as -o ./cell_repo --verify`.
2. Commit `./cell_repo` to Git to review clean pull requests per program, point table, or signal table.
3. Run `kawasaki-as merge ./cell_repo -o ./backup_out.as` to rebuild a faithful `.as` file—original line endings (`CRLF`/`LF`) are restored automatically even if an editor or Git `core.autocrlf` changes them.

---

## Compatible AI Clients & IDEs

Connect `kawasaki-as-mcp` over **stdio** to any MCP-compatible client:

**Antigravity** · **Claude Desktop** · **Claude Code** · **Cursor** · **VS Code** · **Windsurf** · **Cline** · **Codex** · **Gemini CLI**

```json
{
  "mcpServers": {
    "kawasaki-as": {
      "command": "node",
      "args": [
        "/absolute/path/to/Kawasaki-AS-Toolkit/packages/mcp/dist/index.js"
      ]
    }
  }
}
```

<details>
<summary><b>Example commissioning prompts to ask your AI</b></summary>

- *"Inspect `day1.as` and list all PC background programs, motion counts, and configured I/O limits."*
- *"Audit `f_series_buggy.as` and prioritize every `error` that could crash the robot or spike CPU load."*
- *"Compare `day1.as` and `day2.as` — which points moved more than `1.0 mm` or `1.0 deg` between shifts?"*
- *"Trace signal `1020` and tell me every program, `BITS(...)` range, and IFP button referencing it."*
- *"Cross-check `day1.as` against `plc_io_tia.csv` and list all direction or `BITS` width mismatches."*

</details>

---

## Quick Start (Zero Commands!)

Requires **Node.js >= 20**. On Windows, just **double-click**:

- **`Kawasaki-AS-Toolkit.bat`** — Opens the polished bilingual **Desktop Studio** (Inspect & Code Viewer, Diff Points, Static Auditor, Signal Tracer, PLC ↔ Robot I/O, and Git Split/Merge with drag-and-drop and one-click demos).
- **`setup-mcp.bat`** — Opens the **4-Step Visual MCP Setup Wizard** directly (auto-detects Antigravity, Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, Gemini CLI, Codex & DeepSeek Harness, merges safely, and backs up existing configs as `.bak`).

First run automatically installs dependencies and builds if needed. Prefer the terminal?

```bash
git clone https://github.com/urtziDV/Kawasaki-AS-Toolkit.git
cd Kawasaki-AS-Toolkit
npm install
npm run build
npm test
npm run studio
```

### CLI Commands (`kawasaki-as`)

Run via `node packages/cli/dist/index.js` (or link globally with `npm link -w @kawasaki-as/cli`). Every command supports `--json` for CI/CD scripts.

```bash
# Inspect controller metadata, sections, and programs
node packages/cli/dist/index.js inspect fixtures/e_series_day1.as

# Split a monolithic .as backup into a Git-friendly directory (SHA-256 verified)
node packages/cli/dist/index.js split fixtures/e_series_day1.as -o ./cell_repo --verify

# Reassemble back into a single .as file ready for K-ROSET or the robot
node packages/cli/dist/index.js merge ./cell_repo -o ./restored.as

# Commissioning diff with optional noise thresholds
node packages/cli/dist/index.js diff fixtures/e_series_day1.as fixtures/e_series_day2.as --min-mm 1.0 --min-deg 1.0

# Static AS linter / auditor (exits 1 when errors are found)
node packages/cli/dist/index.js audit fixtures/f_series_buggy.as

# Trace a signal number, OX/WX/INT token, or comment keyword
node packages/cli/dist/index.js trace fixtures/e_series_day1.as 1020
node packages/cli/dist/index.js trace fixtures/e_series_day1.as "Gripper"

# Cross-check PLC I/O CSV export (TIA Portal / Rockwell / Sysmac / generic)
node packages/cli/dist/index.js check-plc fixtures/e_series_day1.as fixtures/plc_io_tia.csv
```

---

## MCP Tools Reference

`kawasaki-as-mcp` exposes **7 structured tools** so AI assistants can analyze 20,000+ line backups without exhausting context windows:

| Tool | Parameters | Purpose |
| :--- | :--- | :--- |
| `inspect_backup` | `filePath` | Controller metadata, line endings, section inventory, program summaries & counts |
| `get_program_source` | `filePath`, `programName` | Extract a single `.PROGRAM` section with original backup line numbers |
| `trace_signal` | `filePath`, `query` | Trace signal numbers, `OX`/`WX`/`INT` tokens, covering `BITS()` spans, IFP refs & comment text |
| `audit_program` | `filePath`, `programName?`, `minSeverity?`, `maxOutputs?`, `maxInputs?`, `maxInternals?` | Run static AS rules `AS001`–`AS011` with optional filtering |
| `diff_points` | `oldFilePath`, `newFilePath`, `minMm?`, `minDeg?` | Geometric diff of `.TRANS` (`Δmm`/`Δdeg`) and `.JOINTS` poses |
| `diff_backups` | `oldFilePath`, `newFilePath`, `minMm?`, `minDeg?`, `include*` | Full commissioning diff including signals, variables, and `.PROGRAM` hunks |
| `check_plc_io` | `backupPath`, `plcCsvPath?`, `plcCsvContent?` | Cross-check PLC CSV/TSV (`,` / `;` / `\t`) against AS signals & `BITS` ranges |

---

## Static Audit Rules (`AS001`–`AS011`)

| Rule | Severity | Description |
| :--- | :---: | :--- |
| `AS001` | `error` | `CALL` or `PCEXECUTE` target program does not exist in backup |
| `AS002` | `error` | `GOTO` target label does not exist in the same program |
| `AS003` | `error` | PC / `autostart` loop (`WHILE`, `DO..UNTIL`, backward `GOTO`) without `TWAIT`/`SWAIT`/`WAIT` |
| `AS004` | `error` | Signal number or `BITS(start, width)` range out of controller limits |
| `AS005` | `error` | Writing (`SIGNAL`, `PULSE`, `RESET`, `BITS()=`) to an external input (`1001..1999`) |
| `AS006` | `warning` | Overlapping `BITS(start, width)` ranges with different spans |
| `AS007` | `info` | Signal used in code without a comment in `.SIG_COMMENT` |
| `AS008` | `warning` | Declared `.TRANS`, `.JOINTS`, `.REALS`, or `.STRINGS` item never referenced |
| `AS009` | `error` | Motion instruction targets an undefined point |
| `AS010` | `warning` | Missing explicit `TOOL`/`BASE` before motion, or multiple frame switches in one program |
| `AS011` | `info` | `.PROGRAM` is never called by `CALL`, `PCEXECUTE`, or IFP |

---

## Safety & Offline-First Model

| Layer | Mode | Plant Risk | Details |
| :--- | :--- | :---: | :--- |
| **Block 1 — Current (`v0.1.0`)** | **100% Offline** | None | Reads local `.as` and CSV/TSV files only. No TCP sockets, no live controller writes, no motion commands. |
| **Block 2 — Planned** | **Strict Read-Only Online** | Read-only allowlist | Optional E/F TCP/IP AS terminal client allowing only `STATUS`, `WHERE`, `PCSTATUS`, `IO`, `ERR`, and read-only variable queries; hard rejection of `EXECUTE`, `SIGNAL`, `DO`, `LOAD`, `DELETE`, and motion commands. |

> Always validate any merged or modified `.as` backup inside **K-ROSET** or offline simulation and follow your site's safety procedures before loading onto a physical robot controller. See [SECURITY.md](SECURITY.md).

---

## Tech Stack & Languages

| Package / Tool | Stack | Notes |
| :--- | :--- | :--- |
| `@kawasaki-as/core` | TypeScript 5.8+ (ESM) | Zero runtime dependencies — reusable across CLI, MCP & future packages |
| `@kawasaki-as/cli` | TypeScript + Commander | Human-readable & `--json` output, CI-friendly exit codes |
| `@kawasaki-as/mcp` | TypeScript + `@modelcontextprotocol/sdk` + Zod | Clean `stdio` JSON-RPC server (zero stdout log pollution) |
| Testing & CI | Vitest + GitHub Actions | Automated unit/integration tests across Node.js 20 & 22 |
| Asset Generation | Node.js SVG generator | Reproducible terminal captures via `node scripts/generate-assets.mjs` |

---

## Roadmap

| Block | Status | Scope |
| :--- | :---: | :--- |
| **Block 1 — Offline CLI & MCP** | **Implemented (`v0.1.0`)** | Lossless `.as` parser, Git split/merge, commissioning diff, static linter (`AS001`–`AS011`), signal tracer, PLC I/O checker, CLI & MCP server |
| **Block 2 — Read-Only Online Diagnostics** | Planned | Optional TCP/IP E/F controller diagnostics with strict read-only command allowlist & mock TCP test server |
| **Block 3 — Alarm Knowledge Base** | Planned | Community-maintained Kawasaki E/W/D/P alarm troubleshooting cards exposed via MCP |

---

## Documentation Map

| Path | Description |
| :--- | :--- |
| [README.es.md](README.es.md) | Spanish README (Documentación completa en español) |
| [docs/manual-mcp.es.md](docs/manual-mcp.es.md) | Illustrated step-by-step MCP &amp; Desktop Studio manual (Spanish) |
| [CHANGELOG.md](CHANGELOG.md) | Release history & version changes |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Monorepo design, lossless manifest IR & future extension points |
| [SECURITY.md](SECURITY.md) | Offline-first guarantees, planned Block 2 policy & vulnerability reporting |
| [scripts/generate-assets.mjs](scripts/generate-assets.mjs) | Reproducible generator for CLI SVG captures & architecture diagram |
| [LICENSE](LICENSE) | MIT License |

### Contributing Real-World Samples

The parser and round-trip splitter are currently verified against synthetic E-series (`CRLF`) and F-series (`LF`) fixtures in `fixtures/`. Pull requests or issues containing **anonymized** `.as` backups from real E/F controllers or K-ROSET exports are warmly welcome to catch real-world formatting quirks (especially `.INTER_PANEL_D`, arrays, and controller headers).

---

<div align="center">
  <sub>
    Released under the <a href="LICENSE">MIT License</a> · Built for the Kawasaki Robotics &amp; automation engineering community.<br />
    Kawasaki and K-ROSET are trademarks of Kawasaki Heavy Industries, Ltd. This project is an independent open-source tool with no affiliation with or authorization from Kawasaki Heavy Industries, Ltd.
  </sub>
</div>
