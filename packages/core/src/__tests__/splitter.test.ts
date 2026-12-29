import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { mergeBackupFromDir, splitBackupToDir } from "../splitter.js";

const fixturesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../fixtures");
const tempDirs: string[] = [];

async function makeTempDir() {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kawasaki-as-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("splitter", () => {
  it("performs byte-for-byte identical SHA-256 round-trip on E-series CRLF backup", async () => {
    const tmp = await makeTempDir();
    const splitDir = path.join(tmp, "split");
    const mergedPath = path.join(tmp, "merged.as");
    const originalPath = path.join(fixturesDir, "e_series_day1.as");

    const splitResult = await splitBackupToDir(originalPath, splitDir, { verify: true });
    expect(splitResult.verifiedRoundTrip).toBe(true);

    const mergeResult = await mergeBackupFromDir(splitDir, mergedPath);
    expect(mergeResult.matchesOriginalSha256).toBe(true);

    const [origBuf, mergedBuf] = await Promise.all([readFile(originalPath), readFile(mergedPath)]);
    expect(mergedBuf.equals(origBuf)).toBe(true);
  });

  it("performs byte-for-byte identical SHA-256 round-trip on F-series LF backup", async () => {
    const tmp = await makeTempDir();
    const splitDir = path.join(tmp, "split");
    const mergedPath = path.join(tmp, "merged.as");
    const originalPath = path.join(fixturesDir, "f_series_buggy.as");

    const splitResult = await splitBackupToDir(originalPath, splitDir, { verify: true });
    expect(splitResult.verifiedRoundTrip).toBe(true);

    const mergeResult = await mergeBackupFromDir(splitDir, mergedPath);
    expect(mergeResult.matchesOriginalSha256).toBe(true);
  });

  it("preserves CRLF and untouched sections after editing a split .PROGRAM file", async () => {
    const tmp = await makeTempDir();
    const splitDir = path.join(tmp, "split");
    const mergedPath = path.join(tmp, "merged_edited.as");
    const originalPath = path.join(fixturesDir, "e_series_day1.as");

    await splitBackupToDir(originalPath, splitDir);

    const pickPath = path.join(splitDir, "programs", "pick_part.as");
    const pickContent = await readFile(pickPath, "utf8");
    // Simulate an editor saving with LF instead of CRLF
    const edited = pickContent.replace(/\r\n/g, "\n").replace("SIGNAL 1", "SIGNAL 1\n  TWAIT 0.15");
    await writeFile(pickPath, edited, "utf8");

    const mergeResult = await mergeBackupFromDir(splitDir, mergedPath);
    expect(mergeResult.matchesOriginalSha256).toBe(false);

    const mergedText = await readFile(mergedPath, "utf8");
    expect(mergedText).toContain("TWAIT 0.15");
    // Should still strictly use CRLF throughout (no lone LF)
    expect(/(?<!\r)\n/.test(mergedText)).toBe(false);
    expect(mergedText.endsWith("\r\n")).toBe(true);
  });
});
