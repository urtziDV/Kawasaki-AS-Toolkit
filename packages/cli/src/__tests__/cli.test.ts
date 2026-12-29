import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const cliBin = path.join(rootDir, "packages", "cli", "dist", "index.js");
const fixturesDir = path.join(rootDir, "fixtures");

const tempDirs: string[] = [];
afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

async function runCli(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, [cliBin, ...args]);
    return { code: 0, stdout, stderr };
  } catch (err: unknown) {
    const e = err as { code?: number; stdout?: string; stderr?: string };
    return { code: e.code ?? 1, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
  }
}

describe("kawasaki-as CLI", () => {
  it("runs inspect, split --verify, merge, diff, trace, audit, and check-plc", async () => {
    const day1 = path.join(fixturesDir, "e_series_day1.as");
    const day2 = path.join(fixturesDir, "e_series_day2.as");
    const buggy = path.join(fixturesDir, "f_series_buggy.as");
    const plcCsv = path.join(fixturesDir, "plc_io_tia.csv");

    const insp = await runCli(["inspect", day1, "--json"]);
    expect(insp.code).toBe(0);
    expect(JSON.parse(insp.stdout).metadata.robotModel).toBe("BX200L-B001");

    const tmp = await mkdtemp(path.join(os.tmpdir(), "kawasaki-cli-"));
    tempDirs.push(tmp);
    const splitDir = path.join(tmp, "split");
    const mergedFile = path.join(tmp, "merged.as");

    const sp = await runCli(["split", day1, "-o", splitDir, "--verify", "--json"]);
    expect(sp.code).toBe(0);
    expect(JSON.parse(sp.stdout).verifiedRoundTrip).toBe(true);

    const mg = await runCli(["merge", splitDir, "-o", mergedFile, "--json"]);
    expect(mg.code).toBe(0);
    expect(JSON.parse(mg.stdout).matchesOriginalSha256).toBe(true);

    const df = await runCli(["diff", day1, day2, "--min-mm", "1.0", "--min-deg", "1.0", "--points-only", "--json"]);
    expect(df.code).toBe(0);
    expect(JSON.parse(df.stdout).trans.modified).toHaveLength(1);

    const tr = await runCli(["trace", day1, "1020", "--json"]);
    expect(tr.code).toBe(0);
    expect(JSON.parse(tr.stdout).matches[0].bitsReferences).toHaveLength(1);

    const audClean = await runCli(["audit", day1, "--json"]);
    expect(audClean.code).toBe(0);
    expect(JSON.parse(audClean.stdout).counts.error).toBe(0);

    const audBuggy = await runCli(["audit", buggy, "--json"]);
    expect(audBuggy.code).toBe(1);
    expect(JSON.parse(audBuggy.stdout).counts.error).toBeGreaterThan(0);

    const plc = await runCli(["check-plc", day1, plcCsv, "--json"]);
    expect(plc.code).toBe(1);
    const plcData = JSON.parse(plc.stdout);
    expect(plcData.directionMismatches).toHaveLength(1);
    expect(plcData.bitsMismatches).toHaveLength(1);
  });
});
