import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { diffBackups } from "../diff.js";
import { parseBackup } from "../parser.js";

const fixturesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../fixtures");

describe("diffBackups", () => {
  it("computes geometric Δmm, Δdeg, joint deltas, signal, variable, and program diffs", async () => {
    const [day1Raw, day2Raw] = await Promise.all([
      readFile(path.join(fixturesDir, "e_series_day1.as"), "utf8"),
      readFile(path.join(fixturesDir, "e_series_day2.as"), "utf8")
    ]);

    const diff = diffBackups(parseBackup(day1Raw), parseBackup(day2Raw));

    expect(diff.trans.added.map((p) => p.name)).toEqual(["p_inspect"]);
    expect(diff.trans.removed).toHaveLength(0);
    expect(diff.trans.modified).toHaveLength(2);

    const pick = diff.trans.modified.find((p) => p.name === "p_pick")!;
    expect(pick.dx).toBeCloseTo(3, 6);
    expect(pick.dy).toBeCloseTo(-4, 6);
    expect(pick.deltaMm).toBeCloseTo(5.0, 6);
    expect(pick.dT).toBeCloseTo(2.5, 6);

    const home = diff.joints.modified.find((j) => j.name === "#home")!;
    expect(home.deltas[0]).toBeCloseTo(1.5, 6);
    expect(home.maxJointDeg).toBeCloseTo(1.5, 6);

    expect(diff.signals.commentsAdded.map((c) => c.signal)).toEqual([3]);
    expect(diff.signals.commentsModified[0]).toMatchObject({
      signal: 1,
      oldComment: "Gripper Close",
      newComment: "Gripper Close Valve"
    });

    expect(diff.variables.realsModified).toEqual([
      { name: "cycle_count", oldValue: "0", newValue: "42" }
    ]);

    expect(diff.programs.modified).toHaveLength(1);
    expect(diff.programs.modified[0]!.name).toBe("pick_part");
    expect(diff.programs.modified[0]!.hunks.some((h) => h.type === "add" && h.text.includes("TWAIT 0.2"))).toBe(true);
  });

  it("filters out small point adjustments below minMm / minDeg thresholds", async () => {
    const [day1Raw, day2Raw] = await Promise.all([
      readFile(path.join(fixturesDir, "e_series_day1.as"), "utf8"),
      readFile(path.join(fixturesDir, "e_series_day2.as"), "utf8")
    ]);

    const diff = diffBackups(parseBackup(day1Raw), parseBackup(day2Raw), {
      minMm: 1.0,
      minDeg: 1.0
    });
    expect(diff.trans.modified.map((p) => p.name)).toEqual(["p_pick"]);
  });
});
