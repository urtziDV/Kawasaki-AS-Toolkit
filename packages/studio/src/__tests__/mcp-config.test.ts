import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildManualSnippets, detectAiClientsAsync, registerMcpClients } from "../mcp-config.js";

const tempDirs: string[] = [];

async function makeTempDir() {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kawasaki-studio-cfg-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("mcp-config", () => {
  it("detects clients and safely merges JSON, VS Code servers, and Codex TOML with .bak backups", async () => {
    const homeDir = await makeTempDir();
    const appDataDir = path.join(homeDir, "AppData");
    const mcpEntry = "C:\\tools\\kawasaki-as-mcp\\dist\\index.js";

    // Seed existing Cursor JSON config with another server
    const cursorDir = path.join(homeDir, ".cursor");
    await mkdir(cursorDir, { recursive: true });
    const cursorFile = path.join(cursorDir, "mcp.json");
    await writeFile(
      cursorFile,
      JSON.stringify({ mcpServers: { "other-tool": { command: "other" } } }, null, 2),
      "utf8"
    );

    // Seed existing VS Code mcp.json
    const vscodeDir = path.join(appDataDir, "Code", "User");
    await mkdir(vscodeDir, { recursive: true });
    const vscodeFile = path.join(vscodeDir, "mcp.json");
    await writeFile(
      vscodeFile,
      JSON.stringify({ servers: { existing: { type: "stdio", command: "foo" } } }, null, 2),
      "utf8"
    );

    // Seed existing Codex config.toml
    const codexDir = path.join(homeDir, ".codex");
    await mkdir(codexDir, { recursive: true });
    const codexFile = path.join(codexDir, "config.toml");
    await writeFile(codexFile, "[model]\nname = \"gpt-5\"\n", "utf8");

    const before = await detectAiClientsAsync({ homeDir, appDataDir, platform: "win32" });
    expect(before.find((c) => c.id === "cursor")?.detected).toBe(true);
    expect(before.find((c) => c.id === "cursor")?.alreadyRegistered).toBe(false);
    expect(before.find((c) => c.id === "vscode")?.detected).toBe(true);
    expect(before.find((c) => c.id === "codex")?.detected).toBe(true);

    const results = await registerMcpClients(["cursor", "vscode", "codex"], mcpEntry, {
      homeDir,
      appDataDir,
      platform: "win32"
    });
    expect(results.every((r) => r.status === "registered")).toBe(true);

    // Verify backups created
    expect(existsSync(`${cursorFile}.bak`)).toBe(true);
    expect(existsSync(`${vscodeFile}.bak`)).toBe(true);
    expect(existsSync(`${codexFile}.bak`)).toBe(true);

    // Verify existing entries preserved
    const cursorAfter = JSON.parse(await readFile(cursorFile, "utf8")) as { mcpServers: Record<string, unknown> };
    expect("other-tool" in cursorAfter.mcpServers).toBe(true);
    expect("kawasaki-as" in cursorAfter.mcpServers).toBe(true);

    const vscodeAfter = JSON.parse(await readFile(vscodeFile, "utf8")) as { servers: Record<string, { type?: string }> };
    expect("existing" in vscodeAfter.servers).toBe(true);
    expect(vscodeAfter.servers["kawasaki-as"]?.type).toBe("stdio");

    const codexAfter = await readFile(codexFile, "utf8");
    expect(codexAfter).toContain("[model]");
    expect(codexAfter).toContain("[mcp_servers.kawasaki-as]");

    const after = await detectAiClientsAsync({ homeDir, appDataDir, platform: "win32" });
    expect(after.find((c) => c.id === "cursor")?.alreadyRegistered).toBe(true);
    expect(after.find((c) => c.id === "vscode")?.alreadyRegistered).toBe(true);
    expect(after.find((c) => c.id === "codex")?.alreadyRegistered).toBe(true);

    const snippets = buildManualSnippets(mcpEntry);
    expect(snippets.json).toContain("kawasaki-as");
    expect(snippets.toml).toContain("[mcp_servers.kawasaki-as]");
  });
});
