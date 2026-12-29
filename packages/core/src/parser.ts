import { classifySignal, DEFAULT_SIGNAL_LIMITS, parseSignalToken } from "./signals.js";
import type {
  ControllerMetadata,
  ControllerSeries,
  DedicatedSignal,
  IfpProgramRef,
  IfpSignalRef,
  IfpVarRef,
  IntegerVar,
  JointPose,
  LineEnding,
  ParsedBackup,
  ParsedProgram,
  ParseOptions,
  ProgramCall,
  ProgramGoto,
  ProgramLabel,
  ProgramMotion,
  RawSection,
  RealVar,
  SectionKind,
  SignalComment,
  SignalLimits,
  SignalRef,
  StringVar,
  TransPoint
} from "./types.js";

const SECTION_HEADER_RE = /^\.([A-Z0-9_]+(?:\.)?)(?:\s+(.*))?$/i;
const SECTION_END_RE = /^\.END\s*$/i;
const SINGLE_LINE_DIRECTIVE_RE = /^\.NETCONF\d*(?:\s|$)/i;
const MOTION_INSTRUCTIONS = new Set([
  "JMOVE",
  "LMOVE",
  "C1MOVE",
  "C2MOVE",
  "APPRO",
  "APPROS",
  "DEPART",
  "DEPARTS",
  "HOME",
  "HOME2",
  "DRIVE",
  "JAPPRO",
  "LAPPRO"
]);

const AS_KEYWORDS = new Set([
  "IF", "THEN", "ELSE", "END", "FOR", "TO", "STEP", "WHILE", "DO", "UNTIL",
  "CASE", "VALUE", "ANY", "OF", "CALL", "RETURN", "STOP", "PAUSE", "ABORT",
  "GOTO", "GOSUB", "PCEXECUTE", "PCKILL", "PCABORT", "PCEND", "LOCAL",
  "GLOBAL", "BASE", "TOOL", "NULL", "SPEED", "ACCEL", "DECEL", "ACCURACY",
  "CP", "FINE", "ALWAYS", "NOW", "TYPE", "PRINT", "PROMPT", "TWAIT", "SWAIT",
  "WAIT", "SIGNAL", "PULSE", "RESET", "SIG", "BITS", "AND", "OR", "XOR",
  "NOT", "MOD", "TRUE", "FALSE", "POINT", "HERE", "DECOMPOSE", "SHIFT",
  "TRANS", "FRAME", "INVERSE", "BY", "JMOVE", "LMOVE", "C1MOVE", "C2MOVE",
  "APPRO", "APPROS", "DEPART", "DEPARTS", "HOME", "HOME2", "DRIVE", "JAPPRO",
  "LAPPRO", "TIMER", "DIST", "ABS", "SQRT", "SIN", "COS", "TAN", "ATAN2",
  "INT", "ROUND", "VAL", "LEN", "MID", "ENCODE", "DECODE", "SWITCH", "ON",
  "OFF", "POWER", "CSWITCH", "BREAK", "HALT", "RETRY", "ONE", "IGNORE",
  "OPENI", "CLOSEI", "OPEN", "CLOSE", "RELAX", "GRASP", "DRAW", "TDRAW"
]);

export function detectLineEnding(content: string): LineEnding {
  return content.includes("\r\n") ? "\r\n" : "\n";
}

export function splitExactLines(content: string): { lines: string[]; hasTrailingNewline: boolean; lineEnding: LineEnding } {
  const lineEnding = detectLineEnding(content);
  if (content.length === 0) {
    return { lines: [], hasTrailingNewline: false, lineEnding };
  }
  const hasTrailingNewline = content.endsWith("\r\n") || content.endsWith("\n");
  const normalized = content.replace(/\r\n/g, "\n");
  const rawParts = normalized.split("\n");
  if (hasTrailingNewline) {
    rawParts.pop();
  }
  return { lines: rawParts, hasTrailingNewline, lineEnding };
}

function classifySection(headerToken: string): SectionKind {
  const upper = headerToken.toUpperCase().replace(/\.$/, "");
  if (upper.startsWith("ROBOTDATA")) return "robotdata";
  if (upper === "SYSDATA" || upper === "SYS_DATA" || /^SYSDATA\d+$/.test(upper)) return "sysdata";
  if (upper === "AUXDATA" || /^AUXDATA\d+$/.test(upper)) return "auxdata";
  if (upper === "SIG_COMMENT") return "sig_comment";
  if (upper === "PROGRAM" || upper === "LOCAL_PROGRAM") return "program";
  if (upper === "TRANS") return "trans";
  if (upper === "JOINTS") return "joints";
  if (upper === "REALS") return "reals";
  if (upper === "STRINGS") return "strings";
  if (upper === "INTEGERS" || upper === "INTEGER") return "integers";
  if (upper === "INTER_PANEL_D") return "inter_panel_d";
  if (upper === "INTER_PANEL_TITLE") return "inter_panel_title";
  if (upper === "INTER_PANEL_COLOR_D") return "inter_panel_color_d";
  if (/^NETCONF\d*$/.test(upper)) return "netconf";
  if (upper === "IDE_CMT") return "ide_cmt";
  return "other";
}

function stripInlineComment(line: string): string {
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "\"") {
      inQuotes = !inQuotes;
    } else if (ch === ";" && !inQuotes) {
      return line.slice(0, i);
    }
  }
  return line;
}

function stripStringLiterals(code: string): string {
  return code.replace(/"(?:[^"\\]|\\.)*"/g, "\"\"");
}

function splitTopLevelArgs(expr: string): string[] {
  const result: string[] = [];
  let depth = 0;
  let inQuotes = false;
  let current = "";
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]!;
    if (ch === "\"") {
      inQuotes = !inQuotes;
      current += ch;
    } else if (!inQuotes && ch === "(") {
      depth++;
      current += ch;
    } else if (!inQuotes && ch === ")") {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (!inQuotes && depth === 0 && ch === ",") {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) {
    result.push(current.trim());
  }
  return result;
}

function detectControllerSeries(text: string): ControllerSeries {
  const upper = text.toUpperCase();
  if (/\bASF[_0-9]/.test(upper) || /\bF\d{2}\b/.test(upper) || /_F\d{2}\b/.test(upper) || /FSERIES/.test(upper)) return "F";
  if (/\bASE[_0-9]/.test(upper) || /\bE\d{2}\b/.test(upper) || /_E\d{2}\b/.test(upper) || /ESERIES/.test(upper)) return "E";
  if (/\bASD[_0-9]/.test(upper) || /\bD\d{2}\b/.test(upper) || /_D\d{2}\b/.test(upper)) return "D";
  if (/\bASC[_0-9]/.test(upper) || /\bC\d{2}\b/.test(upper) || /_C\d{2}\b/.test(upper)) return "C";
  return "Unknown";
}

function parseProjectNameFromIdeCmt(sections: RawSection[]): string | undefined {
  for (const section of sections) {
    if (section.kind !== "ide_cmt") continue;
    for (let i = 0; i < section.bodyLines.length; i++) {
      if (section.bodyLines[i]!.trim().toUpperCase() === "@@@ PROJECTNAME @@@") {
        for (let j = i + 1; j < section.bodyLines.length; j++) {
          const next = section.bodyLines[j]!.trim();
          if (!next) continue;
          if (next.startsWith("@@@")) return undefined;
          return next;
        }
      }
    }
  }
  return undefined;
}

function parseMetadata(
  preambleLines: string[],
  sections: RawSection[],
  overrides?: Partial<SignalLimits>
): ControllerMetadata {
  const signalLimits: SignalLimits = {
    maxOutputs: overrides?.maxOutputs ?? DEFAULT_SIGNAL_LIMITS.maxOutputs,
    maxInputs: overrides?.maxInputs ?? DEFAULT_SIGNAL_LIMITS.maxInputs,
    maxInternals: overrides?.maxInternals ?? DEFAULT_SIGNAL_LIMITS.maxInternals
  };

  let robotModel: string | undefined;
  let softwareVersion: string | undefined;
  let servoVersion: string | undefined;
  let cpuBoardType: string | undefined;
  let fieldbus: string | undefined;
  let safetyController: string | undefined;
  let systemName: string | undefined;
  let axesCount: number | undefined;
  let controllerHint = "";

  // Parse preamble lines (.* headers present in real E/F controller backups)
  for (const rawLine of preambleLines) {
    const asMatch = /===\s*AS GROUP\s*===\s*:\s*(AS([EFDC])_[^\s]+)/i.exec(rawLine);
    if (asMatch?.[1]) {
      softwareVersion = asMatch[1].trim();
      controllerHint += ` ${softwareVersion}`;
      continue;
    }

    const servoMatch = /===\s*SERVO GROUP\s*===\s*:\s*([^\s]+)/i.exec(rawLine);
    if (servoMatch?.[1]) {
      servoVersion = servoMatch[1].trim();
      continue;
    }

    const cpuMatch = /Cpu board type\s*:\s*(.+)$/i.exec(rawLine);
    if (cpuMatch?.[1]) {
      const val = cpuMatch[1].trim();
      if (val) cpuBoardType = val;
      continue;
    }

    const fbMatch = /FB1 Port\s*:\s*(.+)$/i.exec(rawLine);
    if (fbMatch?.[1]) {
      const val = fbMatch[1].trim();
      if (val) fieldbus = val;
      continue;
    }

    if (/===\s*CoreCubic-S\s*===/i.test(rawLine)) {
      safetyController = "CoreCubic-S";
    } else if (/===\s*Cubic-S\s*===/i.test(rawLine) && !safetyController) {
      safetyController = "Cubic-S";
    }
  }

  let baseOut: number | undefined;
  let baseIn: number | undefined;
  let baseInt: number | undefined;
  let extSigSum = 0;
  let robotCount = 0;

  for (const section of sections) {
    if (section.kind === "robotdata") robotCount++;
    if (section.kind !== "robotdata" && section.kind !== "auxdata" && section.kind !== "sysdata") {
      continue;
    }
    for (const rawLine of section.bodyLines) {
      const line = stripInlineComment(rawLine).trim();
      if (!line) continue;

      const modelMatch = /^ZROBOT\.NAME\s+(.+)$/i.exec(line);
      if (modelMatch?.[1] && !robotModel) {
        robotModel = modelMatch[1].trim();
        continue;
      }

      // Real E/F format: ZROBOT.TYPE 44 13 4 1517 -23671 CP300L-AC01 ( 2026-02-03 19:00 )
      const typeMatch = /^ZROBOT\.TYPE\s+\S+\s+\S+\s+(\d+)\s+\S+\s+\S+\s+(.+)$/i.exec(line);
      if (typeMatch?.[1] && typeMatch[2]) {
        if (axesCount === undefined) {
          axesCount = Number.parseInt(typeMatch[1], 10);
        }
        if (!robotModel) {
          robotModel = typeMatch[2].replace(/\s*\([^)]*\)\s*$/, "").trim();
        }
        continue;
      }

      const sysMatch = /^ZSYSTEM\s+(.+)$/i.exec(line);
      if (sysMatch?.[1] && !/^\d+\s+\d+/.test(sysMatch[1].trim())) {
        systemName = sysMatch[1].trim();
        if (!softwareVersion) softwareVersion = systemName;
        controllerHint += ` ${systemName}`;
        continue;
      }

      const ctrlMatch = /^ZCONTROLLER\s+(.+)$/i.exec(line);
      if (ctrlMatch?.[1]) {
        controllerHint += ` ${ctrlMatch[1].trim()}`;
        continue;
      }

      const axisMatch = /^ZAXIS\.NUM\s+(\d+)/i.exec(line);
      if (axisMatch?.[1]) {
        axesCount = Number.parseInt(axisMatch[1], 10);
        continue;
      }

      const sigSpecMatch = /^ZSIGSPEC\s+(\d+)\s+(\d+)(?:\s+(\d+))?/i.exec(line);
      if (sigSpecMatch?.[1] && sigSpecMatch[2]) {
        if (baseOut === undefined) baseOut = Number.parseInt(sigSpecMatch[1], 10);
        if (baseIn === undefined) baseIn = Number.parseInt(sigSpecMatch[2], 10);
        if (sigSpecMatch[3] && baseInt === undefined) {
          baseInt = Number.parseInt(sigSpecMatch[3], 10);
        }
        continue;
      }

      const sigSpec2Match = /^ZSIGSPEC2\s+(\d+)\s+(\d+)/i.exec(line);
      if (sigSpec2Match?.[1] && sigSpec2Match[2]) {
        extSigSum = Math.max(
          extSigSum,
          Number.parseInt(sigSpec2Match[1], 10) + Number.parseInt(sigSpec2Match[2], 10)
        );
      }
    }
  }

  if (baseOut !== undefined && overrides?.maxOutputs === undefined) {
    signalLimits.maxOutputs = baseOut + extSigSum;
  }
  if (baseIn !== undefined && overrides?.maxInputs === undefined) {
    signalLimits.maxInputs = baseIn + extSigSum;
  }
  if (baseInt !== undefined && overrides?.maxInternals === undefined) {
    signalLimits.maxInternals = baseInt;
  }

  const projectName = parseProjectNameFromIdeCmt(sections);

  return {
    robotModel,
    controllerSeries: detectControllerSeries(controllerHint),
    softwareVersion,
    servoVersion,
    cpuBoardType,
    fieldbus,
    safetyController,
    projectName,
    robotCount: robotCount > 0 ? robotCount : undefined,
    systemName,
    axesCount,
    signalLimits
  };
}

function parseDedicatedSignals(sections: RawSection[]): DedicatedSignal[] {
  const result: DedicatedSignal[] = [];
  for (const section of sections) {
    if (section.kind !== "sysdata") continue;
    for (let i = 0; i < section.bodyLines.length; i++) {
      const line = stripInlineComment(section.bodyLines[i]!).trim();
      const match = /^DEFSIG_([IO])\s+([A-Za-z0-9_]+)\s+(ON|OFF)\s+(\d+)/i.exec(line);
      if (!match?.[1] || !match[2] || !match[3] || !match[4]) continue;
      const signal = Number.parseInt(match[4], 10);
      const enabled = match[3].toUpperCase() === "ON" && signal > 0;
      if (!enabled) continue;
      result.push({
        name: match[2],
        direction: match[1].toUpperCase() === "I" ? "input" : "output",
        enabled,
        signal,
        lineNumber: section.startLineNumber + 1 + i
      });
    }
  }
  return result;
}

function parseSigComments(section: RawSection): SignalComment[] {
  const comments: SignalComment[] = [];
  for (let i = 0; i < section.bodyLines.length; i++) {
    const line = section.bodyLines[i]!.trim();
    if (!line || line.startsWith(";")) continue;
    const lineNumber = section.startLineNumber + 1 + i;

    const match = /^((?:OX|WX|INT)?\s*\d+)\s+(?:"([^"]*)"|(.*))$/i.exec(line);
    if (!match || !match[1]) continue;

    const rawKey = match[1].replace(/\s+/g, "").toUpperCase();
    const parsed = parseSignalToken(rawKey);
    if (!parsed) continue;

    const comment = (match[2] ?? match[3] ?? "").trim();
    comments.push({
      signal: parsed.signal,
      category: classifySignal(parsed.signal),
      rawKey,
      comment,
      lineNumber
    });
  }
  return comments;
}

function parseTransSection(section: RawSection): TransPoint[] {
  const points: TransPoint[] = [];
  const numPattern = "[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?";
  const re = new RegExp(
    `^([A-Za-z_][A-Za-z0-9_\\.]*(?:\\[[^\\]]+\\])?)\\s+(${numPattern})\\s+(${numPattern})\\s+(${numPattern})\\s+(${numPattern})\\s+(${numPattern})\\s+(${numPattern})\\s*(?:;\\s*(.*))?$`
  );
  for (let i = 0; i < section.bodyLines.length; i++) {
    const line = section.bodyLines[i]!.trim();
    if (!line || line.startsWith(";")) continue;
    const match = re.exec(line);
    if (!match) continue;
    points.push({
      name: match[1]!,
      x: Number.parseFloat(match[2]!),
      y: Number.parseFloat(match[3]!),
      z: Number.parseFloat(match[4]!),
      o: Number.parseFloat(match[5]!),
      a: Number.parseFloat(match[6]!),
      t: Number.parseFloat(match[7]!),
      comment: match[8]?.trim() || undefined,
      lineNumber: section.startLineNumber + 1 + i
    });
  }
  return points;
}

function parseJointsSection(section: RawSection): JointPose[] {
  const poses: JointPose[] = [];
  for (let i = 0; i < section.bodyLines.length; i++) {
    const rawLine = section.bodyLines[i]!.trim();
    if (!rawLine || rawLine.startsWith(";")) continue;
    const semiIdx = rawLine.indexOf(";");
    const codePart = semiIdx >= 0 ? rawLine.slice(0, semiIdx).trim() : rawLine;
    const comment = semiIdx >= 0 ? rawLine.slice(semiIdx + 1).trim() || undefined : undefined;
    const tokens = codePart.split(/\s+/);
    if (tokens.length < 2) continue;
    const name = tokens[0]!;
    if (!name.startsWith("#")) continue;
    const axes = tokens.slice(1).map((t) => Number.parseFloat(t));
    if (axes.some((n) => Number.isNaN(n))) continue;
    poses.push({
      name,
      axes,
      comment,
      lineNumber: section.startLineNumber + 1 + i
    });
  }
  return poses;
}

function parseRealsSection(section: RawSection): RealVar[] {
  const vars: RealVar[] = [];
  for (let i = 0; i < section.bodyLines.length; i++) {
    const code = stripInlineComment(section.bodyLines[i]!).trim();
    if (!code) continue;
    const match = /^([A-Za-z_][A-Za-z0-9_\.]*(?:\[[^\]]+\])?)\s*(?:=|\s)\s*(.+)$/.exec(code);
    if (!match) continue;
    const name = match[1]!;
    const rawValue = match[2]!.trim();
    const numeric = Number(rawValue);
    vars.push({
      name,
      rawValue,
      value: Number.isFinite(numeric) ? numeric : undefined,
      lineNumber: section.startLineNumber + 1 + i
    });
  }
  return vars;
}

function parseIntegersSection(section: RawSection): IntegerVar[] {
  const vars: IntegerVar[] = [];
  for (let i = 0; i < section.bodyLines.length; i++) {
    const code = stripInlineComment(section.bodyLines[i]!).trim();
    if (!code) continue;
    const match = /^(@[A-Za-z_][A-Za-z0-9_\.]*(?:\[[^\]]+\])?)\s*(?:=|\s)\s*(.+)$/.exec(code);
    if (!match) continue;
    const name = match[1]!;
    const rawValue = match[2]!.trim();
    const numeric = Number(rawValue);
    vars.push({
      name,
      rawValue,
      value: Number.isFinite(numeric) ? numeric : undefined,
      lineNumber: section.startLineNumber + 1 + i
    });
  }
  return vars;
}

function parseStringsSection(section: RawSection): StringVar[] {
  const vars: StringVar[] = [];
  for (let i = 0; i < section.bodyLines.length; i++) {
    const code = stripInlineComment(section.bodyLines[i]!).trim();
    if (!code) continue;
    const match = /^(\$[A-Za-z_][A-Za-z0-9_\.]*(?:\[[^\]]+\])?)\s*=\s*"(.*)"\s*$/.exec(code);
    if (!match) continue;
    vars.push({
      name: match[1]!,
      value: match[2]!,
      lineNumber: section.startLineNumber + 1 + i
    });
  }
  return vars;
}

function parseIfpSection(
  section: RawSection,
  knownProgramNames: Set<string>
): { signalRefs: IfpSignalRef[]; programRefs: IfpProgramRef[]; varRefs: IfpVarRef[] } {
  const signalRefs: IfpSignalRef[] = [];
  const programRefs: IfpProgramRef[] = [];
  const varRefs: IfpVarRef[] = [];

  for (let i = 0; i < section.bodyLines.length; i++) {
    const rawLine = section.bodyLines[i]!;
    const trimmed = stripInlineComment(rawLine).trim();
    if (!trimmed) continue;
    const lineNumber = section.startLineNumber + 1 + i;

    // Type-8 IFP variable display/input widget: <slot>,8,"varName",...
    const type8Match = /^\d+\s*,\s*8\s*,\s*"([^"]+)"/.exec(trimmed);
    if (type8Match?.[1]) {
      const varName = type8Match[1].trim();
      if (varName) {
        varRefs.push({ varName, lineNumber, rawLine });
      }
    }

    const noStrings = stripStringLiterals(trimmed);
    const tokens = noStrings.split(/[\s,]+/).filter(Boolean);
    for (const token of tokens) {
      if (/^\d+$/.test(token)) {
        const val = Number.parseInt(token, 10);
        if ((val >= 1001 && val <= 1999) || (val >= 2001 && val <= 2999)) {
          signalRefs.push({ signal: val, lineNumber, rawLine });
        }
      } else if (/^(?:OX|WX|INT)\d+$/i.test(token)) {
        const parsed = parseSignalToken(token);
        if (parsed) {
          signalRefs.push({ signal: parsed.signal, lineNumber, rawLine });
        }
      } else if (knownProgramNames.has(token.toLowerCase())) {
        programRefs.push({ programName: token, lineNumber, rawLine });
      }
    }
  }

  return { signalRefs, programRefs, varRefs };
}

function parseProgramHeader(headerLine: string): {
  name: string;
  params: string[];
  isLocalProgram: boolean;
  isProtected: boolean;
} {
  const trimmed = headerLine.trim();
  const isLocalProgram = /^\.LOCAL_PROGRAM\b/i.test(trimmed);
  const match = /^\.(?:LOCAL_)?PROGRAM\s+(!?)([A-Za-z0-9_\.]+)(?:\s*\(([^)]*)\))?/i.exec(trimmed);
  const isProtected = match?.[1] === "!";
  const name = match?.[2] ?? trimmed.replace(/^\.(?:LOCAL_)?PROGRAM\s+!?/i, "").trim();
  const paramsRaw = match?.[3]?.trim() ?? "";
  const params = paramsRaw
    ? paramsRaw
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
    : [];
  return { name, params, isLocalProgram, isProtected };
}

function extractMotionTarget(arg: string): string | undefined {
  const trimmed = arg.trim();
  if (!trimmed) return undefined;
  const shiftMatch = /^SHIFT\s*\(\s*(\.?#[A-Za-z_][A-Za-z0-9_\.]*|\.?[A-Za-z_][A-Za-z0-9_\.]*)/i.exec(trimmed);
  if (shiftMatch?.[1]) return shiftMatch[1];
  const identMatch = /^(\.?#[A-Za-z_][A-Za-z0-9_\.]*|\.?[A-Za-z_][A-Za-z0-9_\.]*(?:\[[^\]]+\])?)/.exec(trimmed);
  if (identMatch?.[1]) {
    const candidate = identMatch[1];
    if (AS_KEYWORDS.has(candidate.toUpperCase())) return undefined;
    return candidate;
  }
  return undefined;
}

function resolveSignalOperand(
  expr: string,
  realValueMap: Map<string, number>
): { signal: number; negated: boolean; symbolName?: string } | undefined {
  const trimmed = expr.trim();
  if (!trimmed) return undefined;

  // Numeric literal: 1001 or -1001
  const numMatch = /^(-?)\s*(\d+)$/.exec(trimmed);
  if (numMatch?.[2]) {
    return {
      signal: Number.parseInt(numMatch[2], 10),
      negated: numMatch[1] === "-"
    };
  }

  // Symbolic real variable: o_valve, -o_valve, i_ready[1]
  const symMatch = /^(-?)\s*([A-Za-z_][A-Za-z0-9_\.]*(?:\[[^\]]+\])?)$/.exec(trimmed);
  if (symMatch?.[2]) {
    const symbolName = symMatch[2];
    if (AS_KEYWORDS.has(symbolName.toUpperCase())) return undefined;
    const rawVal = realValueMap.get(symbolName.toLowerCase());
    if (rawVal === undefined || !Number.isInteger(rawVal) || rawVal === 0) return undefined;
    const prefixNeg = symMatch[1] === "-";
    const valNeg = rawVal < 0;
    return {
      signal: Math.abs(rawVal),
      negated: prefixNeg !== valNeg,
      symbolName
    };
  }

  return undefined;
}

function parseProgramSection(
  section: RawSection,
  realValueMap: Map<string, number>
): ParsedProgram {
  const { name, params, isLocalProgram, isProtected } = parseProgramHeader(section.headerLine);
  const calls: ProgramCall[] = [];
  const gotos: ProgramGoto[] = [];
  const labels: ProgramLabel[] = [];
  const signalRefs: SignalRef[] = [];
  const motions: ProgramMotion[] = [];
  const frameChanges: ParsedProgram["frameChanges"] = [];
  const localVars = new Set<string>();
  for (const p of params) {
    const cleaned = p.replace(/^\.?&/, "").replace(/\[.*\]$/, "").toLowerCase();
    if (cleaned) {
      localVars.add(cleaned);
      localVars.add(cleaned.replace(/^\./, ""));
    }
  }
  const assignedPoints = new Set<string>();
  const assignedVars = new Set<string>();
  const referencedIdentifiers = new Map<string, number[]>();

  const recordIdent = (ident: string, lineNumber: number) => {
    const base = ident.replace(/\[.*\]$/, "");
    const key = base.toLowerCase();
    const list = referencedIdentifiers.get(key) ?? [];
    list.push(lineNumber);
    referencedIdentifiers.set(key, list);
  };

  for (let i = 0; i < section.bodyLines.length; i++) {
    const rawLine = section.bodyLines[i]!;
    const lineNumber = section.startLineNumber + 1 + i;
    const stripped = stripInlineComment(rawLine);
    let code = stripped.trim();
    if (!code) continue;

    // Numeric label: "10", "10:", or "10 JMOVE ..."
    const numLabelMatch = /^(\d+)(?:\s*:\s*|\s+|$)(.*)$/.exec(code);
    if (numLabelMatch && numLabelMatch[1]) {
      labels.push({ label: numLabelMatch[1], lineNumber });
      code = (numLabelMatch[2] ?? "").trim();
      if (!code) continue;
    } else {
      // Alphanumeric label (including keyword labels used in real AS code like `and:`, `or:`, `reset:`)
      const alphaLabelMatch = /^([A-Za-z_][A-Za-z0-9_]*)\s*:(?!\s*=)(.*)$/.exec(code);
      if (alphaLabelMatch && alphaLabelMatch[1]) {
        labels.push({ label: alphaLabelMatch[1], lineNumber });
        code = (alphaLabelMatch[2] ?? "").trim();
        if (!code) continue;
      }
    }

    const codeNoStrings = stripStringLiterals(code);

    // LOCAL declarations
    const localMatch = /^LOCAL\s+(.+)$/i.exec(codeNoStrings);
    if (localMatch?.[1]) {
      for (const part of localMatch[1].split(",")) {
        const cleaned = part.trim().replace(/^\.?&/, "").replace(/\[.*\]$/, "").toLowerCase();
        if (cleaned) {
          localVars.add(cleaned);
          localVars.add(cleaned.replace(/^\./, ""));
        }
      }
    }

    // POINT / HERE assignments
    const pointAssignMatch = /^(?:POINT|HERE)\s+(\.?#[A-Za-z_][A-Za-z0-9_\.]*|\.?[A-Za-z_][A-Za-z0-9_\.]*)/i.exec(codeNoStrings);
    if (pointAssignMatch?.[1]) {
      assignedPoints.add(pointAssignMatch[1].toLowerCase());
    }

    // Variable assignment LHS: "var = expr"
    const varAssignMatch = /^(\$?[A-Za-z_][A-Za-z0-9_\.]*)(?:\[[^\]]+\])?\s*=(?!=)/.exec(codeNoStrings);
    if (varAssignMatch?.[1] && !AS_KEYWORDS.has(varAssignMatch[1].toUpperCase())) {
      assignedVars.add(varAssignMatch[1].toLowerCase());
    }

    // CALL / PCEXECUTE
    const callMatch = /\bCALL\s+([A-Za-z0-9_\.]+)/i.exec(codeNoStrings);
    if (callMatch?.[1]) {
      calls.push({ target: callMatch[1], lineNumber, kind: "call", rawLine });
    }
    const pcExecMatch = /\bPCEXECUTE\s+(?:\d+\s*:\s*)?([A-Za-z0-9_\.]+)/i.exec(codeNoStrings);
    if (pcExecMatch?.[1]) {
      calls.push({ target: pcExecMatch[1], lineNumber, kind: "pcexecute", rawLine });
    }

    // GOTO
    const gotoMatch = /\bGOTO\s+([A-Za-z0-9_]+)/i.exec(codeNoStrings);
    if (gotoMatch?.[1]) {
      gotos.push({ label: gotoMatch[1], lineNumber, rawLine });
    }

    // TOOL / BASE
    const toolMatch = /^\bTOOL\s+(.+)$/i.exec(codeNoStrings);
    if (toolMatch?.[1]) {
      frameChanges.push({ kind: "tool", value: toolMatch[1].trim(), lineNumber, rawLine });
    }
    const baseMatch = /^\bBASE\s+(.+)$/i.exec(codeNoStrings);
    if (baseMatch?.[1]) {
      frameChanges.push({ kind: "base", value: baseMatch[1].trim(), lineNumber, rawLine });
    }

    // Motion instructions
    const leadWordMatch = /^([A-Z0-9_]+)(?:\s+(.*))?$/i.exec(codeNoStrings);
    if (leadWordMatch?.[1]) {
      const instr = leadWordMatch[1].toUpperCase();
      if (MOTION_INSTRUCTIONS.has(instr)) {
        const rest = (leadWordMatch[2] ?? "").trim();
        const args = rest ? splitTopLevelArgs(rest) : [];
        let target: string | undefined;
        if (instr !== "DEPART" && instr !== "DEPARTS" && instr !== "HOME" && instr !== "HOME2" && instr !== "DRIVE") {
          target = args[0] ? extractMotionTarget(args[0]) : undefined;
        }
        motions.push({ instruction: instr, target, lineNumber, rawLine });
      }
    }

    // Signal write: SIGNAL n1, -n2, o_sym, ...
    const signalStmtMatch = /\bSIGNAL\s+([^:]+)/i.exec(codeNoStrings);
    if (signalStmtMatch?.[1]) {
      const parts = splitTopLevelArgs(signalStmtMatch[1]);
      for (const part of parts) {
        const resolved = resolveSignalOperand(part, realValueMap);
        if (resolved) {
          signalRefs.push({
            signal: resolved.signal,
            negated: resolved.negated,
            symbolName: resolved.symbolName,
            access: "write",
            program: name,
            lineNumber,
            rawLine
          });
        }
      }
    }

    // Signal write: PULSE n [, t] / RESET n
    const pulseMatch = /\bPULSE\s+([^,\s:]+)/i.exec(codeNoStrings);
    if (pulseMatch?.[1]) {
      const resolved = resolveSignalOperand(pulseMatch[1], realValueMap);
      if (resolved) {
        signalRefs.push({
          signal: resolved.signal,
          negated: false,
          symbolName: resolved.symbolName,
          access: "write",
          program: name,
          lineNumber,
          rawLine
        });
      }
    }
    const resetMatch = /\bRESET\s+([^,\s:]+)/i.exec(codeNoStrings);
    if (resetMatch?.[1]) {
      const resolved = resolveSignalOperand(resetMatch[1], realValueMap);
      if (resolved) {
        signalRefs.push({
          signal: resolved.signal,
          negated: true,
          symbolName: resolved.symbolName,
          access: "write",
          program: name,
          lineNumber,
          rawLine
        });
      }
    }

    // Signal wait: SWAIT n1, -n2, i_sym, ...
    const swaitMatch = /\bSWAIT\s+(.+)/i.exec(codeNoStrings);
    if (swaitMatch?.[1]) {
      const parts = splitTopLevelArgs(swaitMatch[1]);
      for (const part of parts) {
        const resolved = resolveSignalOperand(part, realValueMap);
        if (resolved) {
          signalRefs.push({
            signal: resolved.signal,
            negated: resolved.negated,
            symbolName: resolved.symbolName,
            access: "wait",
            program: name,
            lineNumber,
            rawLine
          });
        }
      }
    }

    // Signal read: SIG(...) or SIG (...)
    const sigRe = /\bSIG\s*\(([^)]*)\)/gi;
    let sigMatch: RegExpExecArray | null;
    while ((sigMatch = sigRe.exec(codeNoStrings)) !== null) {
      const inner = sigMatch[1] ?? "";
      for (const part of splitTopLevelArgs(inner)) {
        const resolved = resolveSignalOperand(part, realValueMap);
        if (resolved) {
          signalRefs.push({
            signal: resolved.signal,
            negated: resolved.negated,
            symbolName: resolved.symbolName,
            access: "read",
            program: name,
            lineNumber,
            rawLine
          });
        }
      }
    }

    // BITS(start, width) — supports numeric or symbolic start signal
    const bitsRe = /\bBITS\s*\(\s*([^,\s)]+)\s*,\s*(-?\d+)\s*\)/gi;
    let bitsMatch: RegExpExecArray | null;
    while ((bitsMatch = bitsRe.exec(codeNoStrings)) !== null) {
      const resolved = resolveSignalOperand(bitsMatch[1]!, realValueMap);
      const width = Number.parseInt(bitsMatch[2]!, 10);
      if (!resolved) continue;
      const after = codeNoStrings.slice(bitsMatch.index + bitsMatch[0].length).trimStart();
      const before = codeNoStrings.slice(0, bitsMatch.index).trim();
      const isWrite = before.length === 0 && after.startsWith("=") && !after.startsWith("==");
      signalRefs.push({
        signal: resolved.signal,
        bitWidth: width,
        negated: false,
        symbolName: resolved.symbolName,
        access: isWrite ? "bits_write" : "bits_read",
        program: name,
        lineNumber,
        rawLine
      });
    }

    // Record referenced identifiers (exclude CALL/PCEXECUTE/GOTO targets from var refs,
    // but DO keep symbolic signal variables inside SIG/BITS so AS008 sees them as used!)
    const strippedForIdents = codeNoStrings.replace(
      /\b(?:CALL|PCEXECUTE|GOTO)\s+(?:\d+\s*:\s*)?[A-Za-z0-9_\.]+/gi,
      " "
    );
    const identRe = /(#[A-Za-z_][A-Za-z0-9_\.]*|\$[A-Za-z_][A-Za-z0-9_\.]*|@[A-Za-z_][A-Za-z0-9_\.]*|[A-Za-z_][A-Za-z0-9_\.]*)/g;
    let identMatch: RegExpExecArray | null;
    while ((identMatch = identRe.exec(strippedForIdents)) !== null) {
      const token = identMatch[1]!;
      if (
        token.startsWith("#") ||
        token.startsWith("$") ||
        token.startsWith("@") ||
        !AS_KEYWORDS.has(token.toUpperCase())
      ) {
        recordIdent(token, lineNumber);
      }
    }
  }

  const lowerName = name.toLowerCase();
  const isPcProgram = lowerName.startsWith("autostart") || lowerName.endsWith(".pc");

  return {
    name,
    params,
    isPcProgram,
    isLocalProgram,
    isProtected,
    startLineNumber: section.startLineNumber,
    endLineNumber: section.endLineNumber,
    lines: [...section.bodyLines],
    calls,
    gotos,
    labels,
    signalRefs,
    motions,
    frameChanges,
    localVars,
    assignedPoints,
    assignedVars,
    referencedIdentifiers
  };
}

export function parseBackup(content: string, options?: ParseOptions): ParsedBackup {
  const { lines, hasTrailingNewline, lineEnding } = splitExactLines(content);
  const preambleLines: string[] = [];
  const sections: RawSection[] = [];

  let currentSection: {
    kind: SectionKind;
    headerLine: string;
    name?: string;
    bodyLines: string[];
    startLineNumber: number;
  } | null = null;
  let pendingGap: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const lineNumber = i + 1;

    if (!currentSection) {
      if (SINGLE_LINE_DIRECTIVE_RE.test(line)) {
        if (sections.length === 0) {
          preambleLines.push(...pendingGap);
        } else {
          sections[sections.length - 1]!.interSectionGapAfter.push(...pendingGap);
        }
        pendingGap = [];

        sections.push({
          index: sections.length,
          kind: "netconf",
          headerLine: line,
          endLine: "",
          bodyLines: [],
          rawLines: [line],
          interSectionGapAfter: [],
          startLineNumber: lineNumber,
          endLineNumber: lineNumber
        });
      } else if (SECTION_HEADER_RE.test(line) && !SECTION_END_RE.test(line)) {
        const match = SECTION_HEADER_RE.exec(line)!;
        const kind = classifySection(match[1]!);
        const name = kind === "program" ? parseProgramHeader(line).name : undefined;

        if (sections.length === 0) {
          preambleLines.push(...pendingGap);
        } else {
          sections[sections.length - 1]!.interSectionGapAfter.push(...pendingGap);
        }
        pendingGap = [];

        currentSection = {
          kind,
          headerLine: line,
          name,
          bodyLines: [],
          startLineNumber: lineNumber
        };
      } else {
        pendingGap.push(line);
      }
    } else if (SECTION_END_RE.test(line)) {
      const rawLines = [currentSection.headerLine, ...currentSection.bodyLines, line];
      sections.push({
        index: sections.length,
        kind: currentSection.kind,
        headerLine: currentSection.headerLine,
        endLine: line,
        name: currentSection.name,
        bodyLines: currentSection.bodyLines,
        rawLines,
        interSectionGapAfter: [],
        startLineNumber: currentSection.startLineNumber,
        endLineNumber: lineNumber
      });
      currentSection = null;
    } else {
      currentSection.bodyLines.push(line);
    }
  }

  // Handle trailing unclosed section or trailing gap lines losslessly
  if (currentSection) {
    const rawLines = [currentSection.headerLine, ...currentSection.bodyLines];
    sections.push({
      index: sections.length,
      kind: currentSection.kind,
      headerLine: currentSection.headerLine,
      endLine: "",
      name: currentSection.name,
      bodyLines: currentSection.bodyLines,
      rawLines,
      interSectionGapAfter: [],
      startLineNumber: currentSection.startLineNumber,
      endLineNumber: lines.length
    });
  } else if (pendingGap.length > 0) {
    if (sections.length === 0) {
      preambleLines.push(...pendingGap);
    } else {
      sections[sections.length - 1]!.interSectionGapAfter.push(...pendingGap);
    }
  }

  const metadata = parseMetadata(preambleLines, sections, options?.signalLimits);
  const dedicatedSignals = parseDedicatedSignals(sections);
  const transPoints: TransPoint[] = [];
  const jointPoses: JointPose[] = [];
  const reals: RealVar[] = [];
  const integers: IntegerVar[] = [];
  const strings: StringVar[] = [];
  const signalComments: SignalComment[] = [];

  // Pass 1: data sections (so .REALS is ready for symbolic signal resolution in .PROGRAM)
  for (const section of sections) {
    switch (section.kind) {
      case "trans":
        transPoints.push(...parseTransSection(section));
        break;
      case "joints":
        jointPoses.push(...parseJointsSection(section));
        break;
      case "reals":
        reals.push(...parseRealsSection(section));
        break;
      case "integers":
        integers.push(...parseIntegersSection(section));
        break;
      case "strings":
        strings.push(...parseStringsSection(section));
        break;
      case "sig_comment":
        signalComments.push(...parseSigComments(section));
        break;
      default:
        break;
    }
  }

  const realValueMap = new Map<string, number>();
  for (const rv of reals) {
    if (rv.value !== undefined && Number.isInteger(rv.value)) {
      realValueMap.set(rv.name.toLowerCase(), rv.value);
    }
  }

  // Pass 2: programs
  const programs: ParsedProgram[] = [];
  for (const section of sections) {
    if (section.kind === "program") {
      programs.push(parseProgramSection(section, realValueMap));
    }
  }

  // Pass 3: mark any program invoked via PCEXECUTE as a PC program
  const pcTargets = new Set<string>();
  const knownProgramNames = new Set<string>();
  for (const prog of programs) {
    knownProgramNames.add(prog.name.toLowerCase());
    for (const call of prog.calls) {
      if (call.kind === "pcexecute") {
        pcTargets.add(call.target.toLowerCase());
      }
    }
  }
  for (const prog of programs) {
    if (pcTargets.has(prog.name.toLowerCase())) {
      prog.isPcProgram = true;
    }
  }

  // Pass 4: parse IFP references after knowing all program names
  const ifpSignalRefs: IfpSignalRef[] = [];
  const ifpProgramRefs: IfpProgramRef[] = [];
  const ifpVarRefs: IfpVarRef[] = [];
  for (const section of sections) {
    if (section.kind === "inter_panel_d") {
      const parsed = parseIfpSection(section, knownProgramNames);
      ifpSignalRefs.push(...parsed.signalRefs);
      ifpProgramRefs.push(...parsed.programRefs);
      ifpVarRefs.push(...parsed.varRefs);
    }
  }

  return {
    lineEnding,
    hasTrailingNewline,
    totalLines: lines.length,
    preambleLines,
    sections,
    metadata,
    programs,
    transPoints,
    jointPoses,
    reals,
    integers,
    strings,
    signalComments,
    dedicatedSignals,
    ifpSignalRefs,
    ifpProgramRefs,
    ifpVarRefs
  };
}
