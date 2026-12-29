# Architecture

`kawasaki-as-toolkit` is organized as an `npm workspaces` TypeScript monorepo so the core parser and analysis engine remain dependency-free and reusable across the CLI, MCP server, and future diagnostic/tooling packages. (VS Code editing features are intentionally not duplicated here—see [dRamosCode/kawasaki-as-vscode-extension](https://github.com/dRamosCode/kawasaki-as-vscode-extension).)

## Packages

```text
packages/
├── core/   (@kawasaki-as/core)   Zero-dependency parser, splitter, diff, linter, tracer, PLC I/O checker
├── cli/    (@kawasaki-as/cli)    `kawasaki-as` command-line tool built with Commander
├── mcp/    (@kawasaki-as/mcp)    `kawasaki-as-mcp` stdio MCP server using @modelcontextprotocol/sdk + Zod
└── studio/ (@kawasaki-as/studio) Zero-command bilingual Desktop Studio & 4-step MCP Setup Wizard (localhost HTTP + CSRF token)
```

## Lossless `.as` Representation & Manifest

1. `splitExactLines()` detects the backup line ending (`\r\n` vs `\n`) and whether a trailing newline exists without mutating text.
2. `parseBackup()` segments the file into ordered `RawSection` entries while recording exact `preambleLines` and `interSectionGapAfter` lines between every `.END` and the next section header.
3. `splitBackupToVirtualFiles()` writes each section verbatim into a Git-friendly folder layout and emits `manifest.json`:
   ```json
   {
     "formatVersion": 1,
     "lineEnding": "\r\n",
     "hasTrailingNewline": true,
     "preambleLines": [],
     "originalSha256": "...",
     "entries": [
       { "file": "programs/main.as", "kind": "program", "name": "main", "interSectionGapAfter": [] }
     ]
   }
   ```
4. `mergeVirtualFiles()` normalizes incoming file line endings to `manifest.lineEnding` (preventing Git `core.autocrlf` drift), reassembles in manifest order with exact gap lines, and restores the original trailing newline state.

## Future Extension Points

- **Block 2 (Read-Only Online Terminal)**: New package `packages/online/` exposing a TCP/IP AS terminal client for E/F controllers with a strict allowlist of read-only commands (`STATUS`, `WHERE`, `PCSTATUS`, `IO`, `ERR`, read-only variable inspection) and hard rejection of motion/write instructions.
- **Block 3 (Alarm Knowledge Base)**: New package `packages/alarms/` providing community-authored E/W/D/P alarm troubleshooting cards via MCP.
