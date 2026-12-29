import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { auditBackup } from "../linter.js";
import { parseBackup } from "../parser.js";
import { checkPlcIo, parsePlcIoCsv } from "../plc-io.js";
import { mergeVirtualFiles, splitBackupToVirtualFiles } from "../splitter.js";
import { inspectBackup, traceSignal } from "../tracer.js";

function sha256(s: string): string {
  return createHash("sha256").update(s, "utf8").digest("hex");
}

const SYNTHETIC_REAL_STYLE_BACKUP = [
  ".***************************************************************************",
  ".*=== AS GROUP ===         : ASF_01040200D 2026/03/23 19:51",
  ".*=== SERVO GROUP ===      : SVF_01000002U 2026/02/13 16:33",
  ".*Cpu board type           : 2AA",
  ".*FB1 Port                 : Anybus-CC Slot1 PROFINET 1.25.1",
  ".*=== CoreCubic-S ===      : ",
  ".***************************************************************************",
  ".NETCONF     192.168.0.10,\"cell\",255.255.255.0,0.0.0.0,0.0.0.0,0.0.0.0,\"\"",
  ".NETCONF2     10.10.0.10,255.255.255.0,0.0.0.0",
  ".ROBOTDATA1",
  "ZROBOT.TYPE    44  13   4 9999      -12345   CP300L-AC01 ( 2026-01-01 12:00 )",
  "ZSYSTEM         1   5   1        -106",
  "ZSIGSPEC       64  64 960      -16321",
  "ZSIGSPEC2     832   0      -12481",
  ".END",
  ".SYSDATA",
  "DEFSIG_I EXT_CYC_START   ON   1067",
  "DEFSIG_O MOTOR_ON        ON     65",
  "DEFSIG_O HOME3           OFF     0",
  ".END",
  ".IDE_CMT",
  "@@@ PROJECT @@@",
  "@@@ PROJECTNAME @@@",
  "CELL_DEMO_F",
  "@@@ HISTORY @@@",
  ".END",
  ".SIG_COMMENT",
  ".END",
  ".PROGRAM main()",
  "  BASE NULL",
  "  TOOL t_demo",
  "  SIGNAL o_valve_open",
  "  IF SIG (i_ready[1]) THEN",
  "    speed_val = BITS(i_word_b0, 16)",
  "  END",
  "  CALL check_reach(&p_home, speed_val)",
  "  CALL helper_local",
  "  CALL wait_logic",
  ".END",
  ".PROGRAM !check_reach(.&target, .out_val) #55444; Protected helper",
  "  LMOVE .target+TRANS(,,50)",
  "  .out_val = 1",
  ".END",
  ".LOCAL_PROGRAM helper_local()",
  "  BASE NULL",
  "  TOOL t_demo",
  "  LMOVE p_home",
  ".END",
  ".PROGRAM wait_logic()",
  "  IF 1 == 1 THEN",
  "    GOTO and",
  "  END",
  "and:",
  "  IF 1 == 2 THEN",
  "    GOTO or",
  "  END",
  "or:",
  "  TYPE \"done\"",
  ".END",
  ".TRANS",
  "p_home   500.000   0.000  300.000   0.000  180.000   0.000",
  "t_demo     0.000   0.000  100.000   0.000    0.000   0.000",
  ".END",
  ".REALS",
  "o_valve_open = 12",
  "i_ready[1] = 1012",
  "i_word_b0 = 1105",
  "speed_val = 0",
  "ifp_mode = 1",
  ".END",
  ".INTEGER",
  "@cycle_ms = 123456",
  ".END",
  ".INTER_PANEL_D",
  "5,8,\"ifp_mode\",\"MODE\",\"\",10,15,2,1,-1",
  ".END",
  ""
].join("\r\n");

describe("real-world E/F backup format compatibility", () => {
  it("parses .NETCONF single-line directives, preamble metadata, ZROBOT.TYPE, ZSIGSPEC2, DEFSIG, .INTEGER, .LOCAL_PROGRAM, and protected programs", () => {
    const parsed = parseBackup(SYNTHETIC_REAL_STYLE_BACKUP);
    const summary = inspectBackup(parsed);

    expect(summary.metadata).toMatchObject({
      controllerSeries: "F",
      softwareVersion: "ASF_01040200D",
      servoVersion: "SVF_01000002U",
      cpuBoardType: "2AA",
      fieldbus: "Anybus-CC Slot1 PROFINET 1.25.1",
      safetyController: "CoreCubic-S",
      projectName: "CELL_DEMO_F",
      robotModel: "CP300L-AC01",
      axesCount: 4,
      robotCount: 1,
      signalLimits: { maxOutputs: 896, maxInputs: 896, maxInternals: 960 }
    });

    expect(parsed.dedicatedSignals.map((d) => [d.name, d.direction, d.signal])).toEqual([
      ["EXT_CYC_START", "input", 1067],
      ["MOTOR_ON", "output", 65]
    ]);
    expect(parsed.integers).toEqual([
      expect.objectContaining({ name: "@cycle_ms", value: 123456 })
    ]);
    expect(summary.counts.localPrograms).toBe(1);

    const protectedProg = parsed.programs.find((p) => p.name === "check_reach");
    expect(protectedProg?.isProtected).toBe(true);
    expect(protectedProg?.isLocalProgram).toBe(false);

    const localProg = parsed.programs.find((p) => p.name === "helper_local");
    expect(localProg?.isLocalProgram).toBe(true);
    expect(localProg?.isProtected).toBe(false);
  });

  it("performs lossless SHA-256 split -> merge with .NETCONF, .IDE_CMT, and .LOCAL_PROGRAM", () => {
    const { manifest, files, sha256: origSha } = splitBackupToVirtualFiles(SYNTHETIC_REAL_STYLE_BACKUP);
    const paths = files.map((f) => f.path);

    expect(paths).toContain("system/netconf.as");
    expect(paths).toContain("system/netconf2.as");
    expect(paths).toContain("system/ide_cmt.as");
    expect(paths).toContain("programs/local/helper_local.as");
    expect(paths).toContain("programs/check_reach.as");

    const merged = mergeVirtualFiles(manifest, new Map(files.map((f) => [f.path, f.content])));
    expect(sha256(merged)).toBe(origSha);
  });

  it("eliminates false positives on protected calls, keyword labels, local dot points, symbolic signals, and IFP type-8 vars", () => {
    const parsed = parseBackup(SYNTHETIC_REAL_STYLE_BACKUP);
    const audit = auditBackup(parsed);

    expect(audit.diagnostics.filter((d) => d.ruleId === "AS001")).toHaveLength(0);
    expect(audit.diagnostics.filter((d) => d.ruleId === "AS002")).toHaveLength(0);
    expect(audit.diagnostics.filter((d) => d.ruleId === "AS004")).toHaveLength(0);
    expect(audit.diagnostics.filter((d) => d.ruleId === "AS007")).toHaveLength(0);
    expect(audit.diagnostics.filter((d) => d.ruleId === "AS008")).toHaveLength(0);
    expect(audit.diagnostics.filter((d) => d.ruleId === "AS009")).toHaveLength(0);
  });

  it("traces symbolic .REALS signals, BITS ranges, and dedicated DEFSIG signals, and checks PLC CSV", () => {
    const parsed = parseBackup(SYNTHETIC_REAL_STYLE_BACKUP);

    const bySym = traceSignal(parsed, "o_valve_open");
    expect(bySym.mode).toBe("signal");
    expect(bySym.matches[0]?.signal).toBe(12);
    expect(bySym.matches[0]?.symbolicNames).toEqual(["o_valve_open"]);

    const byBitsMid = traceSignal(parsed, 1110);
    expect(byBitsMid.matches[0]?.bitsReferences).toHaveLength(1);
    expect(byBitsMid.matches[0]?.bitsReferences[0]?.symbolName).toBe("i_word_b0");

    const byDedicated = traceSignal(parsed, "EXT_CYC_START");
    expect(byDedicated.mode).toBe("comment_search");
    expect(byDedicated.matches[0]?.signal).toBe(1067);
    expect(byDedicated.matches[0]?.dedicatedSignal?.name).toBe("EXT_CYC_START");

    const csv = [
      "Name;Direction;Kawasaki_Signal;Width",
      "o_valve_open;ROBOT_TO_PLC;OX12;1",
      "i_ready;PLC_TO_ROBOT;WX1012;1",
      "EXT_CYC_START;PLC_TO_ROBOT;WX1067;1"
    ].join("\n");
    const plc = checkPlcIo(parsed, parsePlcIoCsv(csv));
    expect(plc.directionMismatches).toHaveLength(0);
    expect(plc.bitsMismatches).toHaveLength(0);
    expect(plc.matches).toHaveLength(3);
  });
});
