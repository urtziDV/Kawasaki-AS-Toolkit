#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildManualSnippets,
  detectAiClientsAsync,
  registerMcpClients
} from "./mcp-config.js";
import { startStudioServer } from "./server.js";

function findRepoRoot(): string {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
}

function openAppWindow(url: string): void {
  if (process.platform === "win32") {
    const candidates = [
      path.join(process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "Microsoft\\Edge\\Application\\msedge.exe"),
      path.join(process.env.ProgramFiles ?? "C:\\Program Files", "Microsoft\\Edge\\Application\\msedge.exe"),
      path.join(process.env.ProgramFiles ?? "C:\\Program Files", "Google\\Chrome\\Application\\chrome.exe"),
      path.join(process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "Google\\Chrome\\Application\\chrome.exe")
    ];
    const browser = candidates.find((p) => existsSync(p));
    if (browser) {
      const child = spawn(browser, [`--app=${url}`, "--window-size=1280,840"], {
        detached: true,
        stdio: "ignore"
      });
      child.unref();
      return;
    }
    const fallback = spawn("cmd.exe", ["/c", "start", "", url], {
      detached: true,
      stdio: "ignore"
    });
    fallback.unref();
    return;
  }

  const opener = process.platform === "darwin" ? "open" : "xdg-open";
  const child = spawn(opener, [url], { detached: true, stdio: "ignore" });
  child.unref();
}

async function main() {
  const args = process.argv.slice(2);
  const shouldOpen = args.includes("--open");
  const shouldPrint = args.includes("--print");
  const shouldRegister = args.includes("--register");
  const tabArg = args.find((a) => a.startsWith("--tab="));
  const initialTab = tabArg ? tabArg.slice("--tab=".length) : "setup";
  const portArg = args.find((a) => a.startsWith("--port="));
  const port = portArg ? Number.parseInt(portArg.slice("--port=".length), 10) : 0;

  const repoRoot = findRepoRoot();
  const mcpEntryPath = path.join(repoRoot, "packages", "mcp", "dist", "index.js");

  if (shouldPrint) {
    const snippets = buildManualSnippets(mcpEntryPath);
    console.log("=== JSON (Claude Desktop / Claude Code / Cursor / Antigravity / Windsurf / Cline / Gemini CLI) ===");
    console.log(snippets.json);
    console.log("\n=== VS Code (mcp.json) ===");
    console.log(snippets.vscode);
    console.log("\n=== Codex (~/.codex/config.toml) ===");
    console.log(snippets.toml);
    console.log("\n=== DeepSeek Harness (cordis.patch.yml) ===");
    console.log(snippets.yaml);
    return;
  }

  if (shouldRegister) {
    const clients = await detectAiClientsAsync();
    const detectedIds = clients.filter((c) => c.detected).map((c) => c.id);
    if (detectedIds.length === 0) {
      console.log("No AI clients detected automatically. Run with --print for manual snippets.");
      return;
    }
    const results = await registerMcpClients(detectedIds, mcpEntryPath);
    for (const r of results) {
      console.log(`[${r.status.toUpperCase()}] ${r.name}: ${r.message} (${r.configPath})`);
    }
    return;
  }

  const handle = await startStudioServer({ port, repoRoot, initialTab });
  console.log(`Kawasaki AS Toolkit Studio running at ${handle.url}`);
  console.log("Close this window (or press Ctrl+C) to stop the local server.");

  if (shouldOpen) {
    openAppWindow(handle.url);
  }
}

main().catch((err: unknown) => {
  console.error("Failed to start Kawasaki AS Toolkit Studio:", err);
  process.exit(1);
});
