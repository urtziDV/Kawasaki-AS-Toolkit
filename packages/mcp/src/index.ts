#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createKawasakiMcpServer } from "./server.js";

async function main() {
  const server = createKawasakiMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err: unknown) => {
  console.error("Fatal MCP server error:", err);
  process.exit(1);
});
