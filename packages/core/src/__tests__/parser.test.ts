import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseBackup } from "../parser.js";

const fixturesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../fixtures");

describe("parseBackup", () => {
  it("parses E-series CRLF backup metadata, sections, programs, points, signals, and IFP refs", async () => {
    const raw = await readFile(path.join(fixturesDir, "e_series_day1.as"), "utf8");
    const parsed = parseBackup(raw);

    expect(parsed.lineEnding).toBe("\r\n");
    expect(parsed.hasTrailingNewline).toBe(true);
    expect(parsed.metadata.robotModel).toBe("BX200L-B001");
    expect(parsed.metadata.controllerSeries).toBe("E");
    expect(parsed.metadata.axesCount).toBe(6);
    expect(parsed.metadata.signalLimits).toEqual({ maxOutputs: 512, maxInputs: 512, maxInternals: 512 });

    expect(parsed.programs.map((p) => p.name)).toEqual([
      "main",
      "pick_part",
      "place_part",
      "autostart.pc"
    ]);
    const autoPc = parsed.programs.find((p) => p.name === "autostart.pc");
    expect(autoPc?.isPcProgram).toBe(true);

    expect(parsed.transPoints.length).toBe(5);
    expect(parsed.jointPoses.length).toBe(2);
    expect(parsed.reals.length).toBe(2);
    expect(parsed.strings.length).toBe(1);
    expect(parsed.signalComments.length).toBe(24);
    expect(parsed.signalComments[0]).toMatchObject({ signal: 1, category: "output", rawKey: "OX1", comment: "Gripper Close" });

    expect(parsed.ifpSignalRefs.some((r) => r.signal === 2001)).toBe(true);
    expect(parsed.ifpProgramRefs.some((r) => r.programName.toLowerCase() === "main")).toBe(true);

    const mainProg = parsed.programs.find((p) => p.name === "main")!;
    expect(mainProg.signalRefs.some((r) => r.access === "bits_read" && r.signal === 1017 && r.bitWidth === 8)).toBe(true);
    expect(mainProg.signalRefs.some((r) => r.access === "bits_write" && r.signal === 17 && r.bitWidth === 8)).toBe(true);
  });

  it("parses F-series LF backup and plain numeric .SIG_COMMENT entries", async () => {
    const raw = await readFile(path.join(fixturesDir, "f_series_buggy.as"), "utf8");
    const parsed = parseBackup(raw);

    expect(parsed.lineEnding).toBe("\n");
    expect(parsed.metadata.robotModel).toBe("RS007L-B001");
    expect(parsed.metadata.controllerSeries).toBe("F");
    expect(parsed.signalComments).toHaveLength(4);
    expect(parsed.signalComments[2]).toMatchObject({ signal: 1001, category: "input", comment: "Start Request" });
  });

  it("handles PCEXECUTE target detection and negative multi-signal SIGNAL lines", () => {
    const snippet = [
      ".PROGRAM main()",
      "  PCEXECUTE 1: bg_worker",
      "  SIGNAL -1, 2, -10",
      "  SWAIT 1001, -1002",
      "  IF SIG(1003, -1004) THEN",
      "    TYPE \"ok\"",
      "  END",
      ".END",
      ".PROGRAM bg_worker()",
      "  TWAIT 0.5",
      ".END",
      ""
    ].join("\n");

    const parsed = parseBackup(snippet);
    const worker = parsed.programs.find((p) => p.name === "bg_worker")!;
    expect(worker.isPcProgram).toBe(true);

    const main = parsed.programs.find((p) => p.name === "main")!;
    expect(main.signalRefs.filter((r) => r.access === "write").map((r) => [r.signal, r.negated])).toEqual([
      [1, true],
      [2, false],
      [10, true]
    ]);
    expect(main.signalRefs.filter((r) => r.access === "wait").map((r) => [r.signal, r.negated])).toEqual([
      [1001, false],
      [1002, true]
    ]);
    expect(main.signalRefs.filter((r) => r.access === "read").map((r) => [r.signal, r.negated])).toEqual([
      [1003, false],
      [1004, true]
    ]);
  });
});
