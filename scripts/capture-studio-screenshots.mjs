#!/usr/bin/env node
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { startStudioServer } from "../packages/studio/dist/server.js";

const execFileAsync = promisify(execFile);
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const assetsDir = path.join(rootDir, "docs", "assets");

function findBrowser() {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
  ];
  const found = candidates.find((p) => existsSync(p));
  if (!found) {
    throw new Error("Could not find Chrome or Microsoft Edge for headless screenshots.");
  }
  return found;
}

async function capture(browser, url, outPath) {
  await execFileAsync(
    browser,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--hide-scrollbars",
      "--window-size=1360,860",
      "--virtual-time-budget=4000",
      `--screenshot=${outPath}`,
      url
    ],
    { timeout: 30000 }
  );
  const info = await stat(outPath);
  console.log(`Captured ${path.basename(outPath)} (${info.size} bytes)`);
}

async function main() {
  await mkdir(assetsDir, { recursive: true });
  const browser = findBrowser();
  const handle = await startStudioServer({ port: 0, repoRoot: rootDir, initialTab: "setup" });

  try {
    const shots = [
      ["studio-wizard-step1.png", "/?lang=es&tab=setup&step=1"],
      ["studio-wizard-step2.png", "/?lang=es&tab=setup&step=2"],
      ["studio-wizard-step3.png", "/?lang=es&tab=setup&step=3"],
      ["studio-wizard-step4.png", "/?lang=es&tab=setup&step=4"],
      ["studio-inspect.png", "/?lang=es&tab=inspect&demo=day1"],
      ["studio-audit.png", "/?lang=es&tab=audit&demo=buggy"]
    ];
    for (const [fileName, query] of shots) {
      await capture(browser, `${handle.url}${query}`, path.join(assetsDir, fileName));
    }
  } finally {
    await handle.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
