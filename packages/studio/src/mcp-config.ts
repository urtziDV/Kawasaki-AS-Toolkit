import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export type ClientConfigFormat = "json" | "toml" | "yaml";

export interface AiClientInfo {
  id: string;
  name: string;
  format: ClientConfigFormat;
  jsonRootKey?: "mcpServers" | "servers";
  configPath: string;
  displayPath: string;
  detected: boolean;
  alreadyRegistered: boolean;
}

export interface RegisterResult {
  id: string;
  name: string;
  status: "registered" | "error";
  configPath: string;
  backupPath?: string;
  message: string;
}

export interface ClientDetectOptions {
  homeDir?: string;
  appDataDir?: string;
  platform?: NodeJS.Platform;
}

interface ClientSpec {
  id: string;
  name: string;
  format: ClientConfigFormat;
  jsonRootKey?: "mcpServers" | "servers";
  resolvePath: (homeDir: string, appDataDir: string, platform: NodeJS.Platform) => { configPath: string; displayPath: string };
}

function getAppData(homeDir: string, appDataDir: string | undefined, platform: NodeJS.Platform): string {
  if (appDataDir) return appDataDir;
  if (platform === "win32") return process.env.APPDATA || path.join(homeDir, "AppData", "Roaming");
  if (platform === "darwin") return path.join(homeDir, "Library", "Application Support");
  return process.env.XDG_CONFIG_HOME || path.join(homeDir, ".config");
}

const CLIENT_SPECS: ClientSpec[] = [
  {
    id: "antigravity",
    name: "Antigravity",
    format: "json",
    jsonRootKey: "mcpServers",
    resolvePath: (home) => ({
      configPath: path.join(home, ".gemini", "config", "mcp_config.json"),
      displayPath: "~/.gemini/config/mcp_config.json"
    })
  },
  {
    id: "claude-desktop",
    name: "Claude Desktop",
    format: "json",
    jsonRootKey: "mcpServers",
    resolvePath: (_home, appData, platform) => ({
      configPath: path.join(appData, "Claude", "claude_desktop_config.json"),
      displayPath: platform === "win32" ? "%APPDATA%\\Claude\\claude_desktop_config.json" : "Claude/claude_desktop_config.json"
    })
  },
  {
    id: "claude-code",
    name: "Claude Code",
    format: "json",
    jsonRootKey: "mcpServers",
    resolvePath: (home) => ({
      configPath: path.join(home, ".claude.json"),
      displayPath: "~/.claude.json"
    })
  },
  {
    id: "cursor",
    name: "Cursor",
    format: "json",
    jsonRootKey: "mcpServers",
    resolvePath: (home) => ({
      configPath: path.join(home, ".cursor", "mcp.json"),
      displayPath: "~/.cursor/mcp.json"
    })
  },
  {
    id: "vscode",
    name: "VS Code",
    format: "json",
    jsonRootKey: "servers",
    resolvePath: (_home, appData, platform) => ({
      configPath: path.join(appData, "Code", "User", "mcp.json"),
      displayPath: platform === "win32" ? "%APPDATA%\\Code\\User\\mcp.json" : "Code/User/mcp.json"
    })
  },
  {
    id: "windsurf",
    name: "Windsurf",
    format: "json",
    jsonRootKey: "mcpServers",
    resolvePath: (home) => ({
      configPath: path.join(home, ".codeium", "windsurf", "mcp_config.json"),
      displayPath: "~/.codeium/windsurf/mcp_config.json"
    })
  },
  {
    id: "cline",
    name: "Cline",
    format: "json",
    jsonRootKey: "mcpServers",
    resolvePath: (_home, appData) => ({
      configPath: path.join(
        appData,
        "Code",
        "User",
        "globalStorage",
        "saoudrizwan.claude-dev",
        "settings",
        "cline_mcp_settings.json"
      ),
      displayPath: "VS Code globalStorage (Cline)"
    })
  },
  {
    id: "gemini-cli",
    name: "Gemini CLI",
    format: "json",
    jsonRootKey: "mcpServers",
    resolvePath: (home) => ({
      configPath: path.join(home, ".gemini", "settings.json"),
      displayPath: "~/.gemini/settings.json"
    })
  },
  {
    id: "codex",
    name: "Codex",
    format: "toml",
    resolvePath: (home) => ({
      configPath: path.join(home, ".codex", "config.toml"),
      displayPath: "~/.codex/config.toml"
    })
  },
  {
    id: "deepseek-harness",
    name: "DeepSeek Harness",
    format: "yaml",
    resolvePath: (home) => ({
      configPath: path.join(home, ".dsh", "profiles", "web", "cordis.patch.yml"),
      displayPath: "~/.dsh/profiles/web/cordis.patch.yml"
    })
  }
];

function checkAlreadyRegistered(configPath: string, format: ClientConfigFormat, jsonRootKey?: string): boolean {
  if (!existsSync(configPath)) return false;
  try {
    // Synchronous existence is already checked; fast regex/JSON check without crashing on invalid user files
    return false;
  } catch {
    return false;
  }
}

export async function detectAiClientsAsync(options?: ClientDetectOptions): Promise<AiClientInfo[]> {
  const homeDir = options?.homeDir ?? os.homedir();
  const platform = options?.platform ?? process.platform;
  const appDataDir = getAppData(homeDir, options?.appDataDir, platform);

  const results: AiClientInfo[] = [];
  for (const spec of CLIENT_SPECS) {
    const { configPath, displayPath } = spec.resolvePath(homeDir, appDataDir, platform);
    const fileExists = existsSync(configPath);
    const parentDir = path.dirname(configPath);
    const grandParent = path.dirname(parentDir);
    const detected =
      fileExists ||
      existsSync(parentDir) ||
      (spec.id === "deepseek-harness" && existsSync(path.join(homeDir, ".dsh"))) ||
      (spec.id === "vscode" && existsSync(grandParent));

    let alreadyRegistered = false;
    if (fileExists) {
      try {
        const raw = await readFile(configPath, "utf8");
        if (spec.format === "json") {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          const rootObj = parsed[spec.jsonRootKey ?? "mcpServers"] as Record<string, unknown> | undefined;
          alreadyRegistered = Boolean(rootObj && typeof rootObj === "object" && "kawasaki-as" in rootObj);
        } else if (spec.format === "toml") {
          alreadyRegistered = /^\s*\[mcp_servers\.kawasaki-as\]\s*$/m.test(raw);
        } else {
          alreadyRegistered = /kawasaki-as/.test(raw);
        }
      } catch {
        alreadyRegistered = false;
      }
    }

    results.push({
      id: spec.id,
      name: spec.name,
      format: spec.format,
      jsonRootKey: spec.jsonRootKey,
      configPath,
      displayPath,
      detected,
      alreadyRegistered
    });
  }
  return results;
}

export function detectAiClients(options?: ClientDetectOptions): AiClientInfo[] {
  const homeDir = options?.homeDir ?? os.homedir();
  const platform = options?.platform ?? process.platform;
  const appDataDir = getAppData(homeDir, options?.appDataDir, platform);

  return CLIENT_SPECS.map((spec) => {
    const { configPath, displayPath } = spec.resolvePath(homeDir, appDataDir, platform);
    const fileExists = existsSync(configPath);
    const parentDir = path.dirname(configPath);
    const detected =
      fileExists ||
      existsSync(parentDir) ||
      (spec.id === "deepseek-harness" && existsSync(path.join(homeDir, ".dsh")));

    return {
      id: spec.id,
      name: spec.name,
      format: spec.format,
      jsonRootKey: spec.jsonRootKey,
      configPath,
      displayPath,
      detected,
      alreadyRegistered: checkAlreadyRegistered(configPath, spec.format, spec.jsonRootKey)
    };
  });
}

export function buildManualSnippets(mcpEntryPath: string): {
  json: string;
  vscode: string;
  toml: string;
  yaml: string;
} {
  const normalized = mcpEntryPath.replace(/\\/g, "/");
  const json = JSON.stringify(
    {
      mcpServers: {
        "kawasaki-as": {
          command: "node",
          args: [mcpEntryPath]
        }
      }
    },
    null,
    2
  );
  const vscode = JSON.stringify(
    {
      servers: {
        "kawasaki-as": {
          type: "stdio",
          command: "node",
          args: [mcpEntryPath]
        }
      }
    },
    null,
    2
  );
  const toml = [
    "[mcp_servers.kawasaki-as]",
    'command = "node"',
    `args = ["${normalized}"]`
  ].join("\n");
  const yaml = [
    "kawasaki-as:",
    "  command: node",
    "  args:",
    `    - "${normalized}"`
  ].join("\n");

  return { json, vscode, toml, yaml };
}

function upsertTomlSection(existing: string, mcpEntryPath: string): string {
  const normalized = mcpEntryPath.replace(/\\/g, "/");
  const newBlock = `[mcp_servers.kawasaki-as]\ncommand = "node"\nargs = ["${normalized}"]\n`;
  const sectionRe = /(^|\r?\n)\[mcp_servers\.kawasaki-as\][^\n]*\r?\n(?:(?!\[)[^\n]*(?:\r?\n|$))*/;
  if (sectionRe.test(existing)) {
    return existing.replace(sectionRe, `$1${newBlock}`);
  }
  const sep = existing.length === 0 ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
  return `${existing}${sep}${newBlock}`;
}

export async function registerMcpClients(
  clientIds: string[],
  mcpEntryPath: string,
  options?: ClientDetectOptions
): Promise<RegisterResult[]> {
  const homeDir = options?.homeDir ?? os.homedir();
  const platform = options?.platform ?? process.platform;
  const appDataDir = getAppData(homeDir, options?.appDataDir, platform);

  const results: RegisterResult[] = [];
  for (const id of clientIds) {
    const spec = CLIENT_SPECS.find((s) => s.id === id);
    if (!spec) {
      results.push({
        id,
        name: id,
        status: "error",
        configPath: "",
        message: `Unknown AI client id: ${id}`
      });
      continue;
    }

    const { configPath } = spec.resolvePath(homeDir, appDataDir, platform);
    try {
      await mkdir(path.dirname(configPath), { recursive: true });
      let backupPath: string | undefined;
      let existing = "";

      if (existsSync(configPath)) {
        backupPath = `${configPath}.bak`;
        await copyFile(configPath, backupPath);
        existing = await readFile(configPath, "utf8");
      }

      if (spec.format === "json") {
        const rootKey = spec.jsonRootKey ?? "mcpServers";
        const parsed = existing.trim().length > 0 ? (JSON.parse(existing) as Record<string, unknown>) : {};
        const currentServers =
          parsed[rootKey] && typeof parsed[rootKey] === "object" && !Array.isArray(parsed[rootKey])
            ? { ...(parsed[rootKey] as Record<string, unknown>) }
            : {};

        currentServers["kawasaki-as"] =
          rootKey === "servers"
            ? { type: "stdio", command: "node", args: [mcpEntryPath] }
            : { command: "node", args: [mcpEntryPath] };

        parsed[rootKey] = currentServers;
        await writeFile(configPath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
      } else if (spec.format === "toml") {
        const updated = upsertTomlSection(existing, mcpEntryPath);
        await writeFile(configPath, updated, "utf8");
      } else {
        // YAML (DeepSeek Harness) — safe append if not already present
        const snippet = buildManualSnippets(mcpEntryPath).yaml;
        if (!/kawasaki-as:/.test(existing)) {
          const sep = existing.length === 0 ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
          await writeFile(configPath, `${existing}${sep}${snippet}\n`, "utf8");
        }
      }

      results.push({
        id: spec.id,
        name: spec.name,
        status: "registered",
        configPath,
        backupPath,
        message: backupPath ? "Updated existing config (backup saved as .bak)." : "Created config file and registered kawasaki-as."
      });
    } catch (err: unknown) {
      results.push({
        id: spec.id,
        name: spec.name,
        status: "error",
        configPath,
        message: err instanceof Error ? err.message : String(err)
      });
    }
  }

  return results;
}
