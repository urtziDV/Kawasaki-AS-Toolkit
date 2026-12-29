import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseBackup } from "../parser.js";
import { checkPlcIo, parsePlcIoCsv } from "../plc-io.js";

const fixturesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../fixtures");

describe("PLC I/O cross-check", () => {
  it("parses semicolon-delimited TIA CSV and detects all discrepancy classes", async () => {
    const [backupRaw, csvRaw] = await Promise.all([
      readFile(path.join(fixturesDir, "e_series_day1.as"), "utf8"),
      readFile(path.join(fixturesDir, "plc_io_tia.csv"), "utf8")
    ]);

    const rows = parsePlcIoCsv(csvRaw);
    expect(rows).toHaveLength(8);

    const result = checkPlcIo(parseBackup(backupRaw), rows);
    expect(result.directionMismatches).toHaveLength(1);
    expect(result.directionMismatches[0]!.row.signal).toBe(10);

    expect(result.bitsMismatches).toHaveLength(1);
    expect(result.bitsMismatches[0]!.asSignal).toBe(17);
    expect(result.bitsMismatches[0]!.asBitWidth).toBe(8);
    expect(result.bitsMismatches[0]!.row.width).toBe(4);

    expect(result.missingInRobot.map((r) => r.signal)).toEqual([1050]);
    expect(result.missingInPlc.some((s) => s.signal === 1010)).toBe(true);
    expect(result.commentDiscrepancies.some((d) => d.row.signal === 2)).toBe(true);
    expect(result.matches.some((m) => m.row.signal === 1)).toBe(true);
    expect(result.matches.some((m) => m.row.signal === 1017)).toBe(true);
  });

  it("parses comma-delimited generic CSV with quoted descriptions", async () => {
    const backupRaw = await readFile(path.join(fixturesDir, "e_series_day1.as"), "utf8");
    const csv = [
      "Tag,Direction,Signal,Description",
      "CycleStart,IN,1001,\"Cycle Start, Panel A\"",
      "GripClose,OUT,1,\"Gripper Close\""
    ].join("\n");

    const rows = parsePlcIoCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]!.comment).toBe("Cycle Start, Panel A");

    const result = checkPlcIo(parseBackup(backupRaw), rows);
    expect(result.directionMismatches).toHaveLength(0);
    expect(result.bitsMismatches).toHaveLength(0);
    expect(result.matches).toHaveLength(2);
  });
});
