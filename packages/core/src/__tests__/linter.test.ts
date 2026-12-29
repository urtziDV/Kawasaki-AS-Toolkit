import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { auditBackup } from "../linter.js";
import { parseBackup } from "../parser.js";

const fixturesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../fixtures");

describe("auditBackup", () => {
  it("reports zero errors and zero warnings on clean E-series backup", async () => {
    const raw = await readFile(path.join(fixturesDir, "e_series_day1.as"), "utf8");
    const result = auditBackup(parseBackup(raw));

    expect(result.counts.error).toBe(0);
    expect(result.counts.warning).toBe(0);
  });

  it("triggers all rules AS001 through AS011 on f_series_buggy.as", async () => {
    const raw = await readFile(path.join(fixturesDir, "f_series_buggy.as"), "utf8");
    const result = auditBackup(parseBackup(raw));
    const triggered = new Set(result.diagnostics.map((d) => d.ruleId));

    for (const rule of [
      "AS001", "AS002", "AS003", "AS004", "AS005", "AS006",
      "AS007", "AS008", "AS009", "AS010", "AS011"
    ]) {
      expect(triggered.has(rule), `Expected rule ${rule} to trigger`).toBe(true);
    }

    expect(result.diagnostics.some((d) => d.ruleId === "AS003" && d.program === "autostart.pc")).toBe(true);
    expect(result.diagnostics.some((d) => d.ruleId === "AS005" && d.message.includes("1005"))).toBe(true);
    expect(result.diagnostics.some((d) => d.ruleId === "AS011" && d.program === "dead_sub")).toBe(true);
  });

  it("supports programName and minSeverity filters", async () => {
    const raw = await readFile(path.join(fixturesDir, "f_series_buggy.as"), "utf8");
    const result = auditBackup(parseBackup(raw), {
      programName: "autostart.pc",
      minSeverity: "error"
    });

    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]!.ruleId).toBe("AS003");
  });
});
