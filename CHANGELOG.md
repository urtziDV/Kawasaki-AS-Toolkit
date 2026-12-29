# Changelog

All notable changes to **kawasaki-as-toolkit** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-29

### Added
- **`@kawasaki-as/core`** (zero runtime dependencies):
  - Lossless Kawasaki `.as` parser supporting E-series / F-series backups, `CRLF`/`LF` detection, `.ROBOTDATA1.`, `.AUXDATA` (`ZSIGSPEC`), `.SIG_COMMENT` (`OX`/`WX`/`INT` and numeric formats), `.PROGRAM`, `.TRANS`, `.JOINTS`, `.REALS`, `.STRINGS`, and `.INTER_PANEL_D` references.
  - Byte-for-byte lossless Git splitter & merger (`manifest.json` + SHA-256 verification), normalizing incoming editor/Git line endings back to the original backup format.
  - Geometric commissioning diff engine (`Δmm` Euclidean distance and `Δdeg` orientation/joint deltas) with `--min-mm` / `--min-deg` thresholds, signal/variable diffs, and LCS `.PROGRAM` line hunks.
  - Static AS language linter implementing rules `AS001`–`AS011`.
  - Backup inspector and signal tracer (by number, `OX`/`WX`/`INT` token, `BITS(start, width)` span, IFP ref, or comment keyword).
  - PLC ↔ Kawasaki I/O CSV/TSV cross-checker (delimiter auto-detect for `;`, `,`, `\t`; direction mismatches, `BITS` width mismatches, missing signals, and comment discrepancies).
- **`@kawasaki-as/cli`** (`kawasaki-as`):
  - Commands: `inspect`, `split`, `merge`, `diff`, `audit`, `trace`, `check-plc` with human-readable and `--json` outputs.
- **`@kawasaki-as/studio`** (zero-command Desktop Studio & 4-step MCP Setup Wizard):
  - Double-click launchers: `Kawasaki-AS-Toolkit.bat` and `setup-mcp.bat` (auto-installs and builds on first launch, opens a native Edge/Chrome `--app` window).
  - Bilingual (EN/ES) dark industrial UI with drag-and-drop `.as` / `.csv` files, one-click demos, AS syntax-highlighted code viewer, commissioning diff, clickable audit findings, signal tracer, PLC I/O check, and Git split/merge with native Windows Browse dialogs.
  - Auto-detection and safe `.bak`-backed registration across 10 AI apps (Antigravity, Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, Gemini CLI, Codex, DeepSeek Harness).
  - Real-world E/F-series hardening validated against production `.as` backups: `.NETCONF` single-line directives, preamble firmware/CPU/fieldbus/Cubic-S metadata, `ZROBOT.TYPE`, `ZSIGSPEC2`, `DEFSIG_I`/`DEFSIG_O`, `.INTEGER`, `.LOCAL_PROGRAM`, protected `!` programs, symbolic `.REALS` signal resolution, keyword labels, leading-dot locals, and `.INTER_PANEL_D` type-8 variables.
- **`@kawasaki-as/mcp`** (`kawasaki-as-mcp`):
  - Stdio MCP server exposing 7 structured tools: `inspect_backup`, `get_program_source`, `trace_signal`, `audit_program`, `diff_points`, `diff_backups`, and `check_plc_io`.
- **Fixtures & Tests**:
  - Synthetic E-series (`CRLF`) and F-series (`LF`) `.as` backups plus semicolon-delimited TIA PLC CSV fixture.
  - Vitest test suites across `core`, `cli`, and `mcp` (8 test files, 17 passing tests).
- **Documentation & CI**:
  - Bilingual documentation (`README.md` + `README.es.md`), `docs/ARCHITECTURE.md`, `SECURITY.md`, MIT `LICENSE`, reproducible SVG screenshot generator (`scripts/generate-assets.mjs`), and GitHub Actions CI matrix (Node 20 / 22).
