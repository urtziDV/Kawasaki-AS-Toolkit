import type {
  AuditResult,
  BackupDiff,
  BackupSummary,
  MergeResult,
  PlcCheckResult,
  SignalTraceResult,
  SplitResult
} from "@kawasaki-as/core";

function fmtNum(n: number, digits = 3): string {
  const s = n.toFixed(digits);
  return n >= 0 ? `+${s}` : s;
}

export function formatInspect(summary: BackupSummary): string {
  const lines: string[] = [];
  const m = summary.metadata;
  lines.push("Kawasaki AS Backup Summary");
  lines.push("==========================");
  lines.push(`Robot Model:       ${m.robotModel ?? "Unknown"}`);
  lines.push(`Controller Series: ${m.controllerSeries}`);
  if (m.projectName) lines.push(`Project:           ${m.projectName}`);
  if (m.softwareVersion) lines.push(`Software Version:  ${m.softwareVersion}`);
  if (m.servoVersion) lines.push(`Servo Version:     ${m.servoVersion}`);
  if (m.cpuBoardType) lines.push(`CPU Board:         ${m.cpuBoardType}`);
  if (m.fieldbus) lines.push(`Fieldbus:          ${m.fieldbus}`);
  if (m.safetyController) lines.push(`Safety:            ${m.safetyController}`);
  if (m.axesCount !== undefined) lines.push(`Axes:              ${m.axesCount}`);
  if (m.robotCount !== undefined && m.robotCount > 1) lines.push(`Robots:            ${m.robotCount}`);
  lines.push(`Signal Limits:     OUT=${m.signalLimits.maxOutputs} IN=${m.signalLimits.maxInputs} INT=${m.signalLimits.maxInternals}`);
  lines.push(`Line Ending:       ${summary.lineEnding} (${summary.totalLines} lines, ${summary.sectionCount} sections)`);
  lines.push("");
  lines.push(`Counts: ${summary.counts.programs} programs (${summary.counts.pcPrograms} PC, ${summary.counts.localPrograms} local), ${summary.counts.transPoints} .TRANS, ${summary.counts.jointPoses} .JOINTS, ${summary.counts.reals} .REALS, ${summary.counts.integers} .INTEGER, ${summary.counts.strings} .STRINGS, ${summary.counts.signalComments} signal comments, ${summary.counts.dedicatedSignals} dedicated I/O`);
  if (summary.programs.length > 0) {
    lines.push("");
    lines.push("Programs:");
    for (const p of summary.programs) {
      const kind = p.isPcProgram ? "PC " : p.isLocalProgram ? "LOC" : "AS ";
      const prot = p.isProtected ? "!" : " ";
      lines.push(`  [${kind}]${prot}${p.name.padEnd(24)} ${String(p.lineCount).padStart(4)} lines  ${p.callCount} calls  ${p.motionCount} motions  ${p.signalRefCount} sig-refs`);
    }
  }
  return lines.join("\n");
}

export function formatSplit(result: SplitResult): string {
  const lines = [
    `Split complete -> ${result.outDir}`,
    `Files written:     ${result.fileCount} (+ manifest.json)`,
    `Original SHA-256:  ${result.originalSha256}`
  ];
  if (result.verifiedRoundTrip) {
    lines.push(`Round-trip verify: PASS (SHA-256 matches)`);
  }
  return lines.join("\n");
}

export function formatMerge(result: MergeResult): string {
  return [
    `Merge complete -> ${result.outFilePath}`,
    `Sections merged:   ${result.fileCount}`,
    `SHA-256:           ${result.sha256}`,
    `Matches original:  ${result.matchesOriginalSha256 ? "YES" : "NO (modified)"}`
  ].join("\n");
}

export function formatDiff(diff: BackupDiff, pointsOnly: boolean): string {
  const lines: string[] = [];
  lines.push("Kawasaki AS Backup Diff");
  lines.push("=======================");

  lines.push(`\n.TRANS Points: +${diff.trans.added.length} added, -${diff.trans.removed.length} removed, ~${diff.trans.modified.length} modified`);
  for (const p of diff.trans.added) lines.push(`  [+] ${p.name} (${p.x}, ${p.y}, ${p.z}, ${p.o}, ${p.a}, ${p.t})`);
  for (const p of diff.trans.removed) lines.push(`  [-] ${p.name}`);
  for (const d of diff.trans.modified) {
    lines.push(
      `  [~] ${d.name.padEnd(18)} Δ=${d.deltaMm.toFixed(3)} mm (dX ${fmtNum(d.dx)}, dY ${fmtNum(d.dy)}, dZ ${fmtNum(d.dz)})  max∠=${d.maxAngleDeg.toFixed(3)} deg (dO ${fmtNum(d.dO)}, dA ${fmtNum(d.dA)}, dT ${fmtNum(d.dT)})`
    );
  }

  lines.push(`\n.JOINTS Poses: +${diff.joints.added.length} added, -${diff.joints.removed.length} removed, ~${diff.joints.modified.length} modified`);
  for (const p of diff.joints.added) lines.push(`  [+] ${p.name}`);
  for (const p of diff.joints.removed) lines.push(`  [-] ${p.name}`);
  for (const d of diff.joints.modified) {
    const axisStr = d.deltas.map((v, i) => `J${i + 1}:${fmtNum(v, 2)}`).join(" ");
    lines.push(`  [~] ${d.name.padEnd(18)} maxΔ=${d.maxJointDeg.toFixed(3)} deg (${axisStr})`);
  }

  if (!pointsOnly) {
    const sc = diff.signals;
    if (sc.commentsAdded.length || sc.commentsRemoved.length || sc.commentsModified.length || sc.usedAdded.length || sc.usedRemoved.length) {
      lines.push(`\nSignals: +${sc.commentsAdded.length} comments, -${sc.commentsRemoved.length} removed, ~${sc.commentsModified.length} renamed`);
      for (const c of sc.commentsAdded) lines.push(`  [+] ${c.rawKey} "${c.comment}"`);
      for (const c of sc.commentsRemoved) lines.push(`  [-] ${c.rawKey} "${c.comment}"`);
      for (const c of sc.commentsModified) lines.push(`  [~] ${c.signal}: "${c.oldComment}" -> "${c.newComment}"`);
    }

    const v = diff.variables;
    if (v.realsAdded.length || v.realsRemoved.length || v.realsModified.length || v.stringsAdded.length || v.stringsRemoved.length || v.stringsModified.length) {
      lines.push(`\nVariables: REALS (+${v.realsAdded.length}/-${v.realsRemoved.length}/~${v.realsModified.length}), STRINGS (+${v.stringsAdded.length}/-${v.stringsRemoved.length}/~${v.stringsModified.length})`);
      for (const r of v.realsModified) lines.push(`  [~] ${r.name}: ${r.oldValue} -> ${r.newValue}`);
      for (const s of v.stringsModified) lines.push(`  [~] ${s.name}: "${s.oldValue}" -> "${s.newValue}"`);
    }

    const pr = diff.programs;
    if (pr.added.length || pr.removed.length || pr.modified.length) {
      lines.push(`\nPrograms: +${pr.added.length} added, -${pr.removed.length} removed, ~${pr.modified.length} modified`);
      for (const name of pr.added) lines.push(`  [+] ${name}`);
      for (const name of pr.removed) lines.push(`  [-] ${name}`);
      for (const mod of pr.modified) {
        lines.push(`  [~] ${mod.name} (+${mod.addedCount} / -${mod.removedCount})`);
        for (const h of mod.hunks) {
          const prefix = h.type === "add" ? "+" : "-";
          const lineNo = h.type === "add" ? h.newLine : h.oldLine;
          lines.push(`      ${prefix} L${lineNo}: ${h.text}`);
        }
      }
    }
  }

  return lines.join("\n");
}

export function formatAudit(result: AuditResult): string {
  const lines: string[] = [];
  lines.push(`Audit Result: ${result.counts.error} error(s), ${result.counts.warning} warning(s), ${result.counts.info} info`);
  lines.push(`Signal limits: OUT=${result.limitsUsed.maxOutputs}, IN=${result.limitsUsed.maxInputs}, INT=${result.limitsUsed.maxInternals}`);
  if (result.diagnostics.length === 0) {
    lines.push("No issues found.");
    return lines.join("\n");
  }
  lines.push("");
  for (const d of result.diagnostics) {
    const tag = d.severity === "error" ? "[ERROR]" : d.severity === "warning" ? "[WARN] " : "[INFO] ";
    const where = d.program ?? d.section ?? "backup";
    const loc = d.lineNumber ? `${where}:${d.lineNumber}` : where;
    lines.push(`${tag} ${d.ruleId}  ${loc}  ${d.message}`);
  }
  return lines.join("\n");
}

export function formatTrace(result: SignalTraceResult): string {
  const lines: string[] = [];
  lines.push(`Signal Trace for "${result.query}" (${result.mode}, ${result.matches.length} match(es))`);
  lines.push("=".repeat(60));
  if (result.matches.length === 0) {
    lines.push("No matching signals found.");
    return lines.join("\n");
  }
  for (const entry of result.matches) {
    const details = [
      entry.comment ? `"${entry.comment}"` : null,
      entry.dedicatedSignal ? `Dedicated: ${entry.dedicatedSignal.name}` : null,
      entry.symbolicNames.length > 0 ? `Symbols: ${entry.symbolicNames.join(", ")}` : null
    ].filter(Boolean);
    lines.push(`\n${entry.formattedKey} (${entry.signal}, ${entry.category})${details.length > 0 ? ` — ${details.join(" | ")}` : " — (no comment)"}`);
    if (entry.references.length === 0 && entry.bitsReferences.length === 0 && entry.ifpReferences.length === 0) {
      lines.push("  No references found.");
      continue;
    }
    for (const r of entry.references) {
      const sym = r.symbolName ? ` (${r.symbolName})` : "";
      lines.push(`  [${r.access.toUpperCase()}]${sym} ${r.program ?? "?"}:${r.lineNumber}  ${r.rawLine.trim()}`);
    }
    for (const r of entry.bitsReferences) {
      const sym = r.symbolName ? ` (${r.symbolName})` : "";
      lines.push(`  [${r.access.toUpperCase()} ${r.signal}..${r.signal + (r.bitWidth ?? 1) - 1}]${sym} ${r.program ?? "?"}:${r.lineNumber}  ${r.rawLine.trim()}`);
    }
    for (const r of entry.ifpReferences) {
      lines.push(`  [IFP] L${r.lineNumber}  ${r.rawLine.trim()}`);
    }
  }
  return lines.join("\n");
}

export function formatPlcCheck(result: PlcCheckResult): string {
  const lines: string[] = [];
  lines.push("PLC <-> Kawasaki I/O Cross-Check");
  lines.push("================================");
  lines.push(`PLC rows analyzed:       ${result.totalPlcRows}`);
  lines.push(`Matches:                 ${result.matches.length}`);
  lines.push(`Direction mismatches:    ${result.directionMismatches.length}`);
  lines.push(`BITS width mismatches:   ${result.bitsMismatches.length}`);
  lines.push(`Missing in robot:        ${result.missingInRobot.length}`);
  lines.push(`Missing in PLC:          ${result.missingInPlc.length}`);
  lines.push(`Comment discrepancies:   ${result.commentDiscrepancies.length}`);

  if (result.directionMismatches.length > 0) {
    lines.push("\n[ERROR] Direction Mismatches:");
    for (const m of result.directionMismatches) {
      lines.push(`  Row ${m.row.rowNumber} (${m.row.name}): ${m.reason}`);
    }
  }
  if (result.bitsMismatches.length > 0) {
    lines.push("\n[ERROR] BITS Range/Width Mismatches:");
    for (const m of result.bitsMismatches) {
      lines.push(`  Row ${m.row.rowNumber} (${m.row.name}) vs ${m.program ?? "?"}:${m.lineNumber}: ${m.reason}`);
    }
  }
  if (result.missingInRobot.length > 0) {
    lines.push("\n[WARN] Defined in PLC CSV but unused/uncommented in robot:");
    for (const r of result.missingInRobot) {
      lines.push(`  Row ${r.rowNumber}: ${r.rawSignal} (${r.name})`);
    }
  }
  if (result.missingInPlc.length > 0) {
    lines.push("\n[INFO] External I/O in robot missing from PLC CSV:");
    for (const s of result.missingInPlc) {
      lines.push(`  ${s.formattedKey} (${s.signal})${s.comment ? ` "${s.comment}"` : ""} — ${s.usageCount} ref(s)`);
    }
  }
  if (result.commentDiscrepancies.length > 0) {
    lines.push("\n[INFO] Comment Discrepancies:");
    for (const d of result.commentDiscrepancies) {
      lines.push(`  ${d.row.rawSignal}: PLC="${d.plcText}" vs Robot="${d.robotComment}"`);
    }
  }

  return lines.join("\n");
}
