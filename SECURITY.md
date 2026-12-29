# Security Policy

## Offline-First Guarantee (Block 1)

`kawasaki-as-toolkit` Block 1 operates **100% offline** on local `.as` backup files and CSV/TSV I/O tables:

- It does **not** open network sockets or connect to any robot controller.
- It cannot execute motion commands, modify live signals, load programs, or delete data on plant hardware.
- The `kawasaki-as-mcp` stdio server reads only the file paths explicitly supplied in each tool call and never writes outside requested CLI output paths.

## Future Online Module Policy (Block 2)

If an optional online diagnostic module is added later for E/F controllers, it must enforce:

- Explicit opt-in configuration (disabled by default).
- A strict **read-only command allowlist** (`STATUS`, `WHERE`, `PCSTATUS`, `IO`, `ERR`, read-only variable inspection).
- Hard rejection of write, load, delete, execute, or motion commands (`EXECUTE`, `SIGNAL`, `DO`, `LOAD`, `DELETE`, `JMOVE`, `LMOVE`, etc.).

## Reporting a Vulnerability

Please open a private security advisory in the repository (or contact the maintainers privately) instead of posting sensitive plant backups or security details in a public issue. Always anonymize robot backups before sharing them.
