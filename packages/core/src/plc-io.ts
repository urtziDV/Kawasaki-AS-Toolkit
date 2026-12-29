import { classifySignal, formatSignalKey, parseSignalToken } from "./signals.js";
import type {
  ParsedBackup,
  PlcBitsMismatch,
  PlcCheckMatch,
  PlcCheckResult,
  PlcCommentDiscrepancy,
  PlcDirection,
  PlcDirectionMismatch,
  PlcIoRow,
  RobotSignalOnly
} from "./types.js";

function detectDelimiter(headerLine: string): string {
  const candidates = [";", ",", "\t"];
  let best = ",";
  let bestCount = -1;
  for (const delim of candidates) {
    const count = headerLine.split(delim).length - 1;
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return best;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === "\"") {
      if (inQuotes && line[i + 1] === "\"") {
        current += "\"";
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const idx = headers.indexOf(cand);
    if (idx >= 0) return idx;
  }
  return -1;
}

function inferDirection(dirRaw: string, plcAddress: string, prefix?: string): PlcDirection {
  const d = dirRaw.trim().toUpperCase();
  if (d) {
    if (/(PLC_TO_ROBOT|PLC->ROBOT|TO_ROBOT|ROBOT_IN|^IN$|^DI$|^WX$|PLC_OUT|OUTPUT_TO_ROBOT)/.test(d)) {
      return "plc_to_robot";
    }
    if (/(ROBOT_TO_PLC|ROBOT->PLC|TO_PLC|ROBOT_OUT|^OUT$|^DO$|^OX$|PLC_IN|INPUT_FROM_ROBOT)/.test(d)) {
      return "robot_to_plc";
    }
    if (/(INTERNAL|^INT$)/.test(d)) {
      return "internal";
    }
  }

  const addr = plcAddress.trim().toUpperCase();
  if (addr.startsWith("%Q") || addr.startsWith("Q")) return "plc_to_robot";
  if (addr.startsWith("%I") || addr.startsWith("I")) return "robot_to_plc";

  if (prefix === "WX") return "plc_to_robot";
  if (prefix === "OX") return "robot_to_plc";
  if (prefix === "INT") return "internal";

  return "unknown";
}

export function parsePlcIoCsv(csvContent: string): PlcIoRow[] {
  const clean = csvContent.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = clean.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const delimiter = detectDelimiter(lines[0]!);
  const rawHeaders = parseCsvLine(lines[0]!, delimiter);
  const headers = rawHeaders.map(normalizeHeader);

  const signalIdx = findColumnIndex(headers, [
    "kawasaki_signal",
    "robot_signal",
    "as_signal",
    "signal",
    "signal_no",
    "signal_number",
    "io_signal"
  ]);
  if (signalIdx < 0) {
    throw new Error(
      `PLC I/O CSV is missing a signal column. Expected one of: kawasaki_signal, robot_signal, as_signal, signal. Found headers: ${rawHeaders.join(", ")}`
    );
  }

  const widthIdx = findColumnIndex(headers, ["width", "bits", "bit_width", "length", "size"]);
  const dirIdx = findColumnIndex(headers, ["direction", "io_direction", "type", "io_type", "dir"]);
  const nameIdx = findColumnIndex(headers, ["name", "tag", "tag_name", "symbol", "plc_tag"]);
  const commentIdx = findColumnIndex(headers, ["comment", "description", "desc", "label"]);
  const addrIdx = findColumnIndex(headers, ["plc_address", "logical_address", "address", "addr"]);

  const rows: PlcIoRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const fields = parseCsvLine(lines[i]!, delimiter);
    const rawSignal = fields[signalIdx] ?? "";
    const parsed = parseSignalToken(rawSignal);
    if (!parsed) continue;

    const widthRaw = widthIdx >= 0 ? fields[widthIdx] ?? "" : "";
    const widthParsed = widthRaw ? Number.parseInt(widthRaw, 10) : NaN;
    const width = Number.isInteger(widthParsed) && widthParsed > 0 ? widthParsed : parsed.width ?? 1;

    const dirRaw = dirIdx >= 0 ? fields[dirIdx] ?? "" : "";
    const plcAddress = addrIdx >= 0 ? fields[addrIdx] || undefined : undefined;
    const direction = inferDirection(dirRaw, plcAddress ?? "", parsed.prefix);
    const name = nameIdx >= 0 ? fields[nameIdx] ?? "" : "";
    const comment = commentIdx >= 0 ? fields[commentIdx] || undefined : undefined;

    rows.push({
      rowNumber: i + 1,
      name: name || comment || formatSignalKey(parsed.signal),
      plcAddress,
      direction,
      rawSignal,
      signal: parsed.signal,
      width,
      comment
    });
  }

  return rows;
}

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function textsSimilar(a: string, b: string): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return true;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const tokensA = new Set(na.split(" ").filter((t) => t.length > 1));
  const tokensB = new Set(nb.split(" ").filter((t) => t.length > 1));
  if (tokensA.size === 0 || tokensB.size === 0) return false;
  let shared = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) shared++;
  }
  const minSize = Math.min(tokensA.size, tokensB.size);
  return shared / minSize >= 0.5;
}

export function checkPlcIo(backup: ParsedBackup, plcRows: PlcIoRow[]): PlcCheckResult {
  const commentMap = new Map(backup.signalComments.map((c) => [c.signal, c.comment]));
  for (const d of backup.dedicatedSignals) {
    if (!commentMap.has(d.signal)) {
      commentMap.set(d.signal, d.name);
    }
  }
  const usageCounts = new Map<number, number>();
  const bitsRefs: { signal: number; bitWidth: number; program?: string; lineNumber: number }[] = [];

  for (const prog of backup.programs) {
    for (const ref of prog.signalRefs) {
      if (ref.symbolName && !commentMap.has(ref.signal)) {
        commentMap.set(ref.signal, ref.symbolName);
      }
      if (ref.bitWidth !== undefined && ref.bitWidth > 0) {
        bitsRefs.push({
          signal: ref.signal,
          bitWidth: ref.bitWidth,
          program: ref.program,
          lineNumber: ref.lineNumber
        });
        for (let b = 0; b < ref.bitWidth; b++) {
          const s = ref.signal + b;
          usageCounts.set(s, (usageCounts.get(s) ?? 0) + 1);
        }
      } else {
        usageCounts.set(ref.signal, (usageCounts.get(ref.signal) ?? 0) + 1);
      }
    }
  }

  const plcCoveredSignals = new Set<number>();
  const matches: PlcCheckMatch[] = [];
  const directionMismatches: PlcDirectionMismatch[] = [];
  const bitsMismatches: PlcBitsMismatch[] = [];
  const missingInRobot: PlcIoRow[] = [];
  const commentDiscrepancies: PlcCommentDiscrepancy[] = [];

  for (const row of plcRows) {
    const rowStart = row.signal;
    const rowEnd = row.signal + row.width - 1;
    for (let s = rowStart; s <= rowEnd; s++) {
      plcCoveredSignals.add(s);
    }

    const robotCategory = classifySignal(row.signal);
    const robotComment = commentMap.get(row.signal);

    // Direction check
    let hasDirMismatch = false;
    if (row.direction === "plc_to_robot" && robotCategory === "output") {
      hasDirMismatch = true;
      directionMismatches.push({
        row,
        robotCategory,
        reason: `PLC direction is PLC->Robot (${row.plcAddress ?? "input"}), but Kawasaki signal ${formatSignalKey(row.signal)} is a robot OUTPUT (1..999).`
      });
    } else if (row.direction === "robot_to_plc" && robotCategory === "input") {
      hasDirMismatch = true;
      directionMismatches.push({
        row,
        robotCategory,
        reason: `PLC direction is Robot->PLC (${row.plcAddress ?? "output"}), but Kawasaki signal ${formatSignalKey(row.signal)} is a robot INPUT (1001..1999).`
      });
    }

    // Usage check across the PLC row range
    let totalUsage = 0;
    let hasAnyComment = false;
    for (let s = rowStart; s <= rowEnd; s++) {
      totalUsage += usageCounts.get(s) ?? 0;
      if (commentMap.has(s)) hasAnyComment = true;
    }

    if (totalUsage === 0 && !hasAnyComment) {
      missingInRobot.push(row);
      continue;
    }

    // BITS overlap / width mismatch check
    let hasBitsMismatch = false;
    for (const br of bitsRefs) {
      const brEnd = br.signal + br.bitWidth - 1;
      const overlaps = rowStart <= brEnd && br.signal <= rowEnd;
      if (!overlaps) continue;
      if (row.width > 1 && (br.signal !== rowStart || br.bitWidth !== row.width)) {
        hasBitsMismatch = true;
        bitsMismatches.push({
          row,
          asSignal: br.signal,
          asBitWidth: br.bitWidth,
          program: br.program,
          lineNumber: br.lineNumber,
          reason: `PLC defines range ${rowStart}..${rowEnd} (width ${row.width}), but robot uses BITS(${br.signal}, ${br.bitWidth}) (${br.signal}..${brEnd}).`
        });
      }
    }

    // Comment comparison
    const plcText = row.comment || row.name;
    if (robotComment && plcText && !textsSimilar(plcText, robotComment)) {
      commentDiscrepancies.push({
        row,
        plcText,
        robotComment
      });
    }

    if (!hasDirMismatch && !hasBitsMismatch) {
      matches.push({
        row,
        robotCategory,
        robotComment,
        usageCount: totalUsage
      });
    }
  }

  // Signals present in robot external I/O (outputs/inputs) but missing from PLC CSV
  const allRobotExternal = new Set<number>();
  for (const sig of usageCounts.keys()) {
    const cat = classifySignal(sig);
    if (cat === "output" || cat === "input") allRobotExternal.add(sig);
  }
  for (const c of backup.signalComments) {
    if (c.category === "output" || c.category === "input") allRobotExternal.add(c.signal);
  }
  for (const d of backup.dedicatedSignals) {
    const cat = classifySignal(d.signal);
    if (cat === "output" || cat === "input") allRobotExternal.add(d.signal);
  }

  const missingInPlc: RobotSignalOnly[] = [];
  for (const sig of Array.from(allRobotExternal).sort((a, b) => a - b)) {
    if (plcCoveredSignals.has(sig)) continue;
    missingInPlc.push({
      signal: sig,
      category: classifySignal(sig),
      formattedKey: formatSignalKey(sig),
      comment: commentMap.get(sig),
      usageCount: usageCounts.get(sig) ?? 0
    });
  }

  return {
    totalPlcRows: plcRows.length,
    matches,
    directionMismatches,
    bitsMismatches,
    missingInRobot,
    missingInPlc,
    commentDiscrepancies
  };
}
