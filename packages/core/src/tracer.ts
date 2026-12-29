import { classifySignal, formatSignalKey, parseSignalToken } from "./signals.js";
import type {
  BackupSummary,
  DedicatedSignal,
  ParsedBackup,
  SignalTraceEntry,
  SignalTraceResult
} from "./types.js";

export function inspectBackup(backup: ParsedBackup): BackupSummary {
  return {
    metadata: backup.metadata,
    lineEnding: backup.lineEnding === "\r\n" ? "CRLF" : "LF",
    hasTrailingNewline: backup.hasTrailingNewline,
    totalLines: backup.totalLines,
    sectionCount: backup.sections.length,
    sections: backup.sections.map((s) => ({
      index: s.index,
      kind: s.kind,
      name: s.name,
      startLineNumber: s.startLineNumber,
      endLineNumber: s.endLineNumber,
      lineCount: s.rawLines.length
    })),
    programs: backup.programs.map((p) => ({
      name: p.name,
      params: p.params,
      isPcProgram: p.isPcProgram,
      isLocalProgram: p.isLocalProgram,
      isProtected: p.isProtected,
      lineCount: p.lines.length,
      startLineNumber: p.startLineNumber,
      endLineNumber: p.endLineNumber,
      callCount: p.calls.length,
      motionCount: p.motions.length,
      signalRefCount: p.signalRefs.length
    })),
    counts: {
      programs: backup.programs.length,
      localPrograms: backup.programs.filter((p) => p.isLocalProgram).length,
      pcPrograms: backup.programs.filter((p) => p.isPcProgram).length,
      transPoints: backup.transPoints.length,
      jointPoses: backup.jointPoses.length,
      reals: backup.reals.length,
      integers: backup.integers.length,
      strings: backup.strings.length,
      signalComments: backup.signalComments.length,
      dedicatedSignals: backup.dedicatedSignals.length,
      ifpSignalRefs: backup.ifpSignalRefs.length,
      ifpProgramRefs: backup.ifpProgramRefs.length
    }
  };
}

function collectSymbolMap(backup: ParsedBackup): Map<number, Set<string>> {
  const map = new Map<number, Set<string>>();
  for (const prog of backup.programs) {
    for (const ref of prog.signalRefs) {
      if (!ref.symbolName) continue;
      const set = map.get(ref.signal) ?? new Set<string>();
      set.add(ref.symbolName);
      map.set(ref.signal, set);
    }
  }
  return map;
}

function buildTraceForSignal(
  backup: ParsedBackup,
  signal: number,
  symbolMap: Map<number, Set<string>>,
  dedicatedMap: Map<number, DedicatedSignal>
): SignalTraceEntry {
  const commentEntry = backup.signalComments.find((c) => c.signal === signal);
  const references = [];
  const bitsReferences = [];

  for (const prog of backup.programs) {
    for (const ref of prog.signalRefs) {
      if (ref.bitWidth !== undefined && ref.bitWidth > 0) {
        if (signal >= ref.signal && signal < ref.signal + ref.bitWidth) {
          bitsReferences.push(ref);
        }
      } else if (ref.signal === signal) {
        references.push(ref);
      }
    }
  }

  const ifpReferences = backup.ifpSignalRefs.filter((r) => r.signal === signal);
  const symbolicNames = Array.from(symbolMap.get(signal) ?? []).sort();

  return {
    signal,
    category: classifySignal(signal),
    formattedKey: formatSignalKey(signal),
    comment: commentEntry?.comment,
    symbolicNames,
    dedicatedSignal: dedicatedMap.get(signal),
    references,
    bitsReferences,
    ifpReferences
  };
}

export function traceSignal(backup: ParsedBackup, query: number | string): SignalTraceResult {
  const queryStr = String(query).trim();
  const parsedToken = parseSignalToken(queryStr);
  const symbolMap = collectSymbolMap(backup);
  const dedicatedMap = new Map(backup.dedicatedSignals.map((d) => [d.signal, d]));

  if (parsedToken && parsedToken.width === undefined) {
    return {
      query: queryStr,
      mode: "signal",
      matches: [buildTraceForSignal(backup, parsedToken.signal, symbolMap, dedicatedMap)]
    };
  }

  const lower = queryStr.toLowerCase();

  // Exact symbolic .REALS signal match (e.g. trace "o_grip_close")
  const exactReal = backup.reals.find((r) => r.name.toLowerCase() === lower);
  if (exactReal && exactReal.value !== undefined && Number.isInteger(exactReal.value) && exactReal.value > 0) {
    const hasUsage = backup.programs.some((p) =>
      p.signalRefs.some((ref) => ref.symbolName?.toLowerCase() === lower)
    );
    if (hasUsage || classifySignal(exactReal.value) !== "unknown") {
      return {
        query: queryStr,
        mode: "signal",
        matches: [buildTraceForSignal(backup, exactReal.value, symbolMap, dedicatedMap)]
      };
    }
  }

  const matched = new Set<number>();

  for (const c of backup.signalComments) {
    if (c.comment.toLowerCase().includes(lower) || c.rawKey.toLowerCase().includes(lower)) {
      matched.add(c.signal);
    }
  }
  for (const d of backup.dedicatedSignals) {
    if (d.name.toLowerCase().includes(lower)) {
      matched.add(d.signal);
    }
  }
  for (const [sig, names] of symbolMap.entries()) {
    for (const sym of names) {
      if (sym.toLowerCase().includes(lower)) {
        matched.add(sig);
      }
    }
  }

  const uniqueSignals = Array.from(matched).sort((a, b) => a - b);
  return {
    query: queryStr,
    mode: "comment_search",
    matches: uniqueSignals.map((sig) => buildTraceForSignal(backup, sig, symbolMap, dedicatedMap))
  };
}
