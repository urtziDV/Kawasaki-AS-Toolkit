import { classifySignal, formatSignalKey, isSignalInRange, signalCategoryBounds } from "./signals.js";
import type {
  AuditOptions,
  AuditResult,
  DiagnosticSeverity,
  LintDiagnostic,
  ParsedBackup,
  ParsedProgram,
  SignalLimits
} from "./types.js";

const SEVERITY_RANK: Record<DiagnosticSeverity, number> = {
  error: 0,
  warning: 1,
  info: 2
};

function stripComment(line: string): string {
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "\"") inQuotes = !inQuotes;
    else if (ch === ";" && !inQuotes) return line.slice(0, i);
  }
  return line;
}

function hasYieldInRange(lines: string[], startIdx: number, endIdx: number): boolean {
  const from = Math.max(0, startIdx);
  const to = Math.min(lines.length - 1, endIdx);
  for (let i = from; i <= to; i++) {
    const code = stripComment(lines[i]!).replace(/"(?:[^"\\]|\\.)*"/g, "\"\"");
    if (/\b(?:TWAIT|SWAIT|WAIT)\b/i.test(code)) {
      return true;
    }
  }
  return false;
}

function checkPcInfiniteLoops(prog: ParsedProgram): LintDiagnostic[] {
  const diagnostics: LintDiagnostic[] = [];
  if (!prog.isPcProgram) return diagnostics;

  const lines = prog.lines;
  const reportedLines = new Set<number>();

  // 1) Block loops: WHILE ... END, DO ... UNTIL
  const stack: { kind: "while" | "do" | "if" | "for" | "case"; startIdx: number; lineNumber: number; rawLine: string }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i]!;
    const code = stripComment(rawLine).trim().replace(/"(?:[^"\\]|\\.)*"/g, "\"\"");
    if (!code) continue;

    if (/^WHILE\b/i.test(code)) {
      stack.push({ kind: "while", startIdx: i, lineNumber: prog.startLineNumber + 1 + i, rawLine });
    } else if (/^DO\b/i.test(code) && !/\bWHILE\b/i.test(code)) {
      stack.push({ kind: "do", startIdx: i, lineNumber: prog.startLineNumber + 1 + i, rawLine });
    } else if (/^IF\b/i.test(code) && /\bTHEN\s*$/i.test(code)) {
      stack.push({ kind: "if", startIdx: i, lineNumber: prog.startLineNumber + 1 + i, rawLine });
    } else if (/^FOR\b/i.test(code)) {
      stack.push({ kind: "for", startIdx: i, lineNumber: prog.startLineNumber + 1 + i, rawLine });
    } else if (/^CASE\b/i.test(code)) {
      stack.push({ kind: "case", startIdx: i, lineNumber: prog.startLineNumber + 1 + i, rawLine });
    } else if (/^UNTIL\b/i.test(code)) {
      // Close nearest DO
      for (let s = stack.length - 1; s >= 0; s--) {
        if (stack[s]!.kind === "do") {
          const opened = stack.splice(s, 1)[0]!;
          if (!hasYieldInRange(lines, opened.startIdx, i)) {
            reportedLines.add(opened.lineNumber);
            diagnostics.push({
              ruleId: "AS003",
              severity: "error",
              program: prog.name,
              lineNumber: opened.lineNumber,
              rawLine: opened.rawLine,
              message: `PC program '${prog.name}' has a DO..UNTIL loop without TWAIT/SWAIT/WAIT (risk of high CPU load).`
            });
          }
          break;
        }
      }
    } else if (/^END\s*$/i.test(code)) {
      const opened = stack.pop();
      if (opened && opened.kind === "while") {
        if (!hasYieldInRange(lines, opened.startIdx, i)) {
          reportedLines.add(opened.lineNumber);
          diagnostics.push({
            ruleId: "AS003",
            severity: "error",
            program: prog.name,
            lineNumber: opened.lineNumber,
            rawLine: opened.rawLine,
            message: `PC program '${prog.name}' has a WHILE loop without TWAIT/SWAIT/WAIT (risk of high CPU load).`
          });
        }
      }
    }
  }

  // Unclosed WHILE loops count as missing yield check
  for (const opened of stack) {
    if (opened.kind === "while" && !hasYieldInRange(lines, opened.startIdx, lines.length - 1)) {
      if (!reportedLines.has(opened.lineNumber)) {
        diagnostics.push({
          ruleId: "AS003",
          severity: "error",
          program: prog.name,
          lineNumber: opened.lineNumber,
          rawLine: opened.rawLine,
          message: `PC program '${prog.name}' has a WHILE loop without TWAIT/SWAIT/WAIT (risk of high CPU load).`
        });
      }
    }
  }

  // 2) Backward GOTO loops
  const labelLineMap = new Map<string, number>();
  for (const lbl of prog.labels) {
    labelLineMap.set(lbl.label.toLowerCase(), lbl.lineNumber);
  }
  for (const g of prog.gotos) {
    const targetLine = labelLineMap.get(g.label.toLowerCase());
    if (targetLine !== undefined && targetLine < g.lineNumber) {
      const startIdx = targetLine - (prog.startLineNumber + 1);
      const endIdx = g.lineNumber - (prog.startLineNumber + 1);
      if (!hasYieldInRange(lines, startIdx, endIdx) && !reportedLines.has(g.lineNumber)) {
        diagnostics.push({
          ruleId: "AS003",
          severity: "error",
          program: prog.name,
          lineNumber: g.lineNumber,
          rawLine: g.rawLine,
          message: `PC program '${prog.name}' loops back via 'GOTO ${g.label}' without TWAIT/SWAIT/WAIT (risk of high CPU load).`
        });
      }
    }
  }

  return diagnostics;
}

export function auditBackup(backup: ParsedBackup, options?: AuditOptions): AuditResult {
  const limits: SignalLimits = {
    maxOutputs: options?.signalLimits?.maxOutputs ?? backup.metadata.signalLimits.maxOutputs,
    maxInputs: options?.signalLimits?.maxInputs ?? backup.metadata.signalLimits.maxInputs,
    maxInternals: options?.signalLimits?.maxInternals ?? backup.metadata.signalLimits.maxInternals
  };
  const disabled = new Set((options?.disabledRules ?? []).map((r) => r.toUpperCase()));
  const minRank = SEVERITY_RANK[options?.minSeverity ?? "info"];
  const programFilter = options?.programName?.toLowerCase();

  const isEnabled = (ruleId: string) => !disabled.has(ruleId);
  const diagnostics: LintDiagnostic[] = [];

  const programNames = new Set(backup.programs.map((p) => p.name.toLowerCase()));
  const commentedSignals = new Set(backup.signalComments.map((c) => c.signal));
  const declaredTrans = new Set(backup.transPoints.map((p) => p.name.replace(/\[.*\]$/, "").toLowerCase()));
  const declaredJoints = new Set(backup.jointPoses.map((j) => j.name.replace(/\[.*\]$/, "").toLowerCase()));

  // Track called programs globally (for AS011)
  const calledPrograms = new Set<string>();
  for (const prog of backup.programs) {
    for (const call of prog.calls) {
      calledPrograms.add(call.target.toLowerCase());
    }
  }
  for (const ifpProg of backup.ifpProgramRefs) {
    calledPrograms.add(ifpProg.programName.toLowerCase());
  }

  // Track global BITS spans (for AS006)
  const bitsSpans: { start: number; end: number; width: number; program: string; lineNumber: number; rawLine: string }[] = [];
  const reportedUncommentedBits = new Set<string>();
  const reportedUncommentedSignals = new Set<number>();

  for (const prog of backup.programs) {
    const matchesFilter = !programFilter || prog.name.toLowerCase() === programFilter;
    const labelSet = new Set(prog.labels.map((l) => l.label.toLowerCase()));

    // AS001: Missing CALL / PCEXECUTE target
    if (matchesFilter && isEnabled("AS001")) {
      for (const call of prog.calls) {
        if (!programNames.has(call.target.toLowerCase())) {
          diagnostics.push({
            ruleId: "AS001",
            severity: "error",
            program: prog.name,
            lineNumber: call.lineNumber,
            rawLine: call.rawLine,
            message: `${call.kind === "pcexecute" ? "PCEXECUTE" : "CALL"} target program '${call.target}' does not exist in backup.`
          });
        }
      }
    }

    // AS002: Broken GOTO label
    if (matchesFilter && isEnabled("AS002")) {
      for (const g of prog.gotos) {
        if (!labelSet.has(g.label.toLowerCase())) {
          diagnostics.push({
            ruleId: "AS002",
            severity: "error",
            program: prog.name,
            lineNumber: g.lineNumber,
            rawLine: g.rawLine,
            message: `GOTO target label '${g.label}' does not exist in program '${prog.name}'.`
          });
        }
      }
    }

    // AS003: PC program infinite loop without TWAIT/SWAIT/WAIT
    if (matchesFilter && isEnabled("AS003")) {
      diagnostics.push(...checkPcInfiniteLoops(prog));
    }

    // AS004, AS005, collect AS006, AS007
    for (const ref of prog.signalRefs) {
      if (ref.bitWidth !== undefined) {
        const end = ref.signal + ref.bitWidth - 1;
        bitsSpans.push({
          start: ref.signal,
          end,
          width: ref.bitWidth,
          program: prog.name,
          lineNumber: ref.lineNumber,
          rawLine: ref.rawLine
        });

        if (matchesFilter && isEnabled("AS004")) {
          const cat = classifySignal(ref.signal);
          const bounds = signalCategoryBounds(cat, limits);
          if (ref.bitWidth <= 0 || ref.bitWidth > 32) {
            diagnostics.push({
              ruleId: "AS004",
              severity: "error",
              program: prog.name,
              lineNumber: ref.lineNumber,
              rawLine: ref.rawLine,
              message: `BITS(${ref.signal}, ${ref.bitWidth}) has invalid bit width ${ref.bitWidth}.`
            });
          } else if (!bounds || ref.signal < bounds.min || end > bounds.max) {
            diagnostics.push({
              ruleId: "AS004",
              severity: "error",
              program: prog.name,
              lineNumber: ref.lineNumber,
              rawLine: ref.rawLine,
              message: `BITS(${ref.signal}, ${ref.bitWidth}) range ${ref.signal}..${end} exceeds controller ${cat} bounds${bounds ? ` (${bounds.min}..${bounds.max})` : ""}.`
            });
          }
        }

        if (matchesFilter && isEnabled("AS005") && ref.access === "bits_write" && classifySignal(ref.signal) === "input") {
          diagnostics.push({
            ruleId: "AS005",
            severity: "error",
            program: prog.name,
            lineNumber: ref.lineNumber,
            rawLine: ref.rawLine,
            message: `Writing to external input range BITS(${ref.signal}, ${ref.bitWidth}) is invalid.`
          });
        }

        const skipUncommentedSymbolic = Boolean(ref.symbolName) && backup.signalComments.length === 0;
        if (matchesFilter && isEnabled("AS007") && !skipUncommentedSymbolic && ref.bitWidth > 0) {
          const spanKey = `${ref.signal}:${ref.bitWidth}`;
          if (!reportedUncommentedBits.has(spanKey)) {
            let missingCount = 0;
            for (let b = 0; b < ref.bitWidth; b++) {
              if (!commentedSignals.has(ref.signal + b)) missingCount++;
            }
            if (missingCount > 0) {
              reportedUncommentedBits.add(spanKey);
              diagnostics.push({
                ruleId: "AS007",
                severity: "info",
                program: prog.name,
                lineNumber: ref.lineNumber,
                rawLine: ref.rawLine,
                message: `BITS(${ref.signal}, ${ref.bitWidth}) has ${missingCount}/${ref.bitWidth} signals without comments in .SIG_COMMENT.`
              });
            }
          }
        }
      } else {
        if (matchesFilter && isEnabled("AS004") && !isSignalInRange(ref.signal, limits)) {
          diagnostics.push({
            ruleId: "AS004",
            severity: "error",
            program: prog.name,
            lineNumber: ref.lineNumber,
            rawLine: ref.rawLine,
            message: `Signal ${formatSignalKey(ref.signal)} (${ref.signal}) is outside configured controller limits (out:${limits.maxOutputs}, in:${limits.maxInputs}, int:${limits.maxInternals}).`
          });
        }

        if (matchesFilter && isEnabled("AS005") && ref.access === "write" && classifySignal(ref.signal) === "input") {
          diagnostics.push({
            ruleId: "AS005",
            severity: "error",
            program: prog.name,
            lineNumber: ref.lineNumber,
            rawLine: ref.rawLine,
            message: `Attempting to write to external input signal ${formatSignalKey(ref.signal)} (${ref.signal}).`
          });
        }

        const skipUncommentedSymbolic = Boolean(ref.symbolName) && backup.signalComments.length === 0;
        if (matchesFilter && isEnabled("AS007") && !skipUncommentedSymbolic && !commentedSignals.has(ref.signal) && !reportedUncommentedSignals.has(ref.signal)) {
          reportedUncommentedSignals.add(ref.signal);
          diagnostics.push({
            ruleId: "AS007",
            severity: "info",
            program: prog.name,
            lineNumber: ref.lineNumber,
            rawLine: ref.rawLine,
            message: `Signal ${formatSignalKey(ref.signal)} (${ref.signal}) is used without a comment in .SIG_COMMENT.`
          });
        }
      }
    }

    // AS009: Undefined motion target point
    if (matchesFilter && isEnabled("AS009")) {
      for (const motion of prog.motions) {
        if (!motion.target) continue;
        if (motion.target.startsWith(".")) continue; // AS local variable (e.g. .p1, .pos_dest)
        const base = motion.target.replace(/\[.*\]$/, "").toLowerCase();
        if (base === "null" || base === "here") continue;
        const known =
          declaredTrans.has(base) ||
          declaredJoints.has(base) ||
          prog.localVars.has(base) ||
          prog.assignedPoints.has(base);
        if (!known) {
          diagnostics.push({
            ruleId: "AS009",
            severity: "error",
            program: prog.name,
            lineNumber: motion.lineNumber,
            rawLine: motion.rawLine,
            message: `Motion instruction '${motion.instruction}' references undefined point '${motion.target}'.`
          });
        }
      }
    }

    // AS010: Missing or inconsistent BASE / TOOL usage
    if (matchesFilter && isEnabled("AS010")) {
      const frameMotions = prog.motions.filter((m) => m.instruction !== "HOME" && m.instruction !== "HOME2" && m.instruction !== "DRIVE");
      if (frameMotions.length > 0) {
        const firstMotionLine = frameMotions[0]!.lineNumber;
        const toolChanges = prog.frameChanges.filter((f) => f.kind === "tool");
        const baseChanges = prog.frameChanges.filter((f) => f.kind === "base");
        const toolSetBeforeMotion = toolChanges.some((t) => t.lineNumber < firstMotionLine);
        const baseSetBeforeMotion = baseChanges.some((b) => b.lineNumber < firstMotionLine);

        if (!toolSetBeforeMotion || !baseSetBeforeMotion) {
          const missing = [
            !toolSetBeforeMotion ? "TOOL" : null,
            !baseSetBeforeMotion ? "BASE" : null
          ].filter(Boolean).join(" and ");
          diagnostics.push({
            ruleId: "AS010",
            severity: "warning",
            program: prog.name,
            lineNumber: firstMotionLine,
            rawLine: frameMotions[0]!.rawLine,
            message: `Motion '${frameMotions[0]!.instruction}' runs before ${missing} is explicitly set in program '${prog.name}'.`
          });
        }

        const distinctTools = new Set(toolChanges.map((t) => t.value.toLowerCase()));
        if (distinctTools.size > 1) {
          diagnostics.push({
            ruleId: "AS010",
            severity: "warning",
            program: prog.name,
            lineNumber: toolChanges[1]!.lineNumber,
            rawLine: toolChanges[1]!.rawLine,
            message: `Program '${prog.name}' switches TOOL multiple times (${Array.from(distinctTools).join(" -> ")}); verify active tool frame.`
          });
        }
        const distinctBases = new Set(baseChanges.map((b) => b.value.toLowerCase()));
        if (distinctBases.size > 1) {
          diagnostics.push({
            ruleId: "AS010",
            severity: "warning",
            program: prog.name,
            lineNumber: baseChanges[1]!.lineNumber,
            rawLine: baseChanges[1]!.rawLine,
            message: `Program '${prog.name}' switches BASE multiple times (${Array.from(distinctBases).join(" -> ")}); verify active base frame.`
          });
        }
      }
    }

    // AS011: Uncalled program
    if (matchesFilter && isEnabled("AS011")) {
      const lower = prog.name.toLowerCase();
      const isEntry = lower === "main" || prog.isPcProgram;
      if (!isEntry && !calledPrograms.has(lower)) {
        diagnostics.push({
          ruleId: "AS011",
          severity: "info",
          program: prog.name,
          lineNumber: prog.startLineNumber,
          message: `Program '${prog.name}' is never called by CALL, PCEXECUTE, or IFP.`
        });
      }
    }
  }

  // AS006: Overlapping BITS ranges (backup-wide)
  if (isEnabled("AS006")) {
    const reportedPairs = new Set<string>();
    for (let i = 0; i < bitsSpans.length; i++) {
      for (let j = i + 1; j < bitsSpans.length; j++) {
        const a = bitsSpans[i]!;
        const b = bitsSpans[j]!;
        if (a.start === b.start && a.width === b.width) continue;
        if (a.width <= 0 || b.width <= 0) continue;
        const overlaps = a.start <= b.end && b.start <= a.end;
        if (!overlaps) continue;
        const key = `${a.start}:${a.width}|${b.start}:${b.width}`;
        const revKey = `${b.start}:${b.width}|${a.start}:${a.width}`;
        if (reportedPairs.has(key) || reportedPairs.has(revKey)) continue;
        reportedPairs.add(key);

        if (!programFilter || a.program.toLowerCase() === programFilter || b.program.toLowerCase() === programFilter) {
          diagnostics.push({
            ruleId: "AS006",
            severity: "warning",
            program: b.program,
            lineNumber: b.lineNumber,
            rawLine: b.rawLine,
            message: `BITS(${b.start}, ${b.width}) (${b.start}..${b.end}) overlaps with BITS(${a.start}, ${a.width}) (${a.start}..${a.end}) in '${a.program}'.`
          });
        }
      }
    }
  }

  // AS008: Declared but unused points / joints / reals / strings (backup-wide, skip when filtering to one program)
  if (!programFilter && isEnabled("AS008")) {
    const allReferenced = new Set<string>();
    for (const prog of backup.programs) {
      for (const key of prog.referencedIdentifiers.keys()) {
        allReferenced.add(key);
      }
      for (const motion of prog.motions) {
        if (motion.target) allReferenced.add(motion.target.replace(/\[.*\]$/, "").toLowerCase());
      }
      for (const fc of prog.frameChanges) {
        const token = fc.value.split(/\s+/)[0]?.replace(/\[.*\]$/, "").toLowerCase();
        if (token) allReferenced.add(token);
      }
    }
    for (const ifpVar of backup.ifpVarRefs) {
      allReferenced.add(ifpVar.varName.replace(/\[.*\]$/, "").toLowerCase());
    }

    for (const pt of backup.transPoints) {
      const key = pt.name.replace(/\[.*\]$/, "").toLowerCase();
      if (!allReferenced.has(key)) {
        diagnostics.push({
          ruleId: "AS008",
          severity: "warning",
          section: ".TRANS",
          lineNumber: pt.lineNumber,
          message: `Point '${pt.name}' declared in .TRANS is never referenced in any program.`
        });
      }
    }
    for (const jp of backup.jointPoses) {
      const key = jp.name.replace(/\[.*\]$/, "").toLowerCase();
      if (!allReferenced.has(key)) {
        diagnostics.push({
          ruleId: "AS008",
          severity: "warning",
          section: ".JOINTS",
          lineNumber: jp.lineNumber,
          message: `Joint pose '${jp.name}' declared in .JOINTS is never referenced in any program.`
        });
      }
    }
    for (const rv of backup.reals) {
      const key = rv.name.replace(/\[.*\]$/, "").toLowerCase();
      if (!allReferenced.has(key)) {
        diagnostics.push({
          ruleId: "AS008",
          severity: "warning",
          section: ".REALS",
          lineNumber: rv.lineNumber,
          message: `Real variable '${rv.name}' declared in .REALS is never referenced in any program.`
        });
      }
    }
    for (const sv of backup.strings) {
      const key = sv.name.replace(/\[.*\]$/, "").toLowerCase();
      if (!allReferenced.has(key)) {
        diagnostics.push({
          ruleId: "AS008",
          severity: "warning",
          section: ".STRINGS",
          lineNumber: sv.lineNumber,
          message: `String variable '${sv.name}' declared in .STRINGS is never referenced in any program.`
        });
      }
    }
  }

  const filtered = diagnostics.filter((d) => SEVERITY_RANK[d.severity] <= minRank);
  filtered.sort((a, b) => {
    const rankDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (rankDiff !== 0) return rankDiff;
    const locA = a.program ?? a.section ?? "";
    const locB = b.program ?? b.section ?? "";
    const locDiff = locA.localeCompare(locB);
    if (locDiff !== 0) return locDiff;
    return (a.lineNumber ?? 0) - (b.lineNumber ?? 0);
  });

  const errorCount = filtered.filter((d) => d.severity === "error").length;
  const warningCount = filtered.filter((d) => d.severity === "warning").length;
  const infoCount = filtered.filter((d) => d.severity === "info").length;

  return {
    diagnostics: filtered,
    counts: {
      error: errorCount,
      warning: warningCount,
      info: infoCount,
      total: filtered.length
    },
    limitsUsed: limits
  };
}
