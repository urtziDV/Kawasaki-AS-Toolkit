import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseBackup } from "../parser.js";
import { inspectBackup, traceSignal } from "../tracer.js";

const fixturesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../fixtures");

describe("tracer & inspect", () => {
  it("inspects backup summary accurately", async () => {
    const raw = await readFile(path.join(fixturesDir, "e_series_day1.as"), "utf8");
    const summary = inspectBackup(parseBackup(raw));

    expect(summary.lineEnding).toBe("CRLF");
    expect(summary.counts.programs).toBe(4);
    expect(summary.counts.pcPrograms).toBe(1);
    expect(summary.counts.transPoints).toBe(5);
  });

  it("traces signal inside BITS(1017, 8) range, by prefix, by IFP, and by comment text", async () => {
    const raw = await readFile(path.join(fixturesDir, "e_series_day1.as"), "utf8");
    const parsed = parseBackup(raw);

    const bitMid = traceSignal(parsed, 1020);
    expect(bitMid.mode).toBe("signal");
    expect(bitMid.matches[0]!.comment).toBe("PLC Job Bit3");
    expect(bitMid.matches[0]!.bitsReferences).toHaveLength(1);
    expect(bitMid.matches[0]!.bitsReferences[0]!.signal).toBe(1017);

    const wx = traceSignal(parsed, "WX1001");
    expect(wx.matches[0]!.signal).toBe(1001);
    expect(wx.matches[0]!.references.some((r) => r.access === "wait" && r.program === "main")).toBe(true);

    const internal = traceSignal(parsed, 2001);
    expect(internal.matches[0]!.ifpReferences.length).toBeGreaterThan(0);

    const text = traceSignal(parsed, "Gripper");
    expect(text.mode).toBe("comment_search");
    expect(text.matches.map((m) => m.signal)).toEqual([1, 2]);
  });
});
