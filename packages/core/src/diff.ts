import type {
  BackupDiff,
  DiffOptions,
  JointDelta,
  ParsedBackup,
  PointDelta,
  ProgramDiffEntry,
  ProgramDiffHunk,
  SignalCommentChange,
  VariableChange
} from "./types.js";

const EPSILON = 1e-9;

function round(n: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

function collectUsedSignals(backup: ParsedBackup): Set<number> {
  const set = new Set<number>();
  for (const prog of backup.programs) {
    for (const ref of prog.signalRefs) {
      if (ref.bitWidth && ref.bitWidth > 0) {
        for (let b = 0; b < ref.bitWidth; b++) {
          set.add(ref.signal + b);
        }
      } else {
        set.add(ref.signal);
      }
    }
  }
  for (const ref of backup.ifpSignalRefs) {
    set.add(ref.signal);
  }
  return set;
}

function computeLineDiff(oldLines: string[], newLines: string[]): ProgramDiffHunk[] {
  const m = oldLines.length;
  const n = newLines.length;

  // Compute LCS length table with a safety cap for huge programs
  if (m * n > 250_000) {
    const hunks: ProgramDiffHunk[] = [];
    const maxLen = Math.max(m, n);
    for (let i = 0; i < maxLen; i++) {
      const a = oldLines[i];
      const b = newLines[i];
      if (a === b) continue;
      if (a !== undefined) hunks.push({ type: "remove", oldLine: i + 1, text: a });
      if (b !== undefined) hunks.push({ type: "add", newLine: i + 1, text: b });
    }
    return hunks;
  }

  const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    const row = dp[i]!;
    const nextRow = dp[i + 1]!;
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        row[j] = (nextRow[j + 1] ?? 0) + 1;
      } else {
        row[j] = Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
      }
    }
  }

  const hunks: ProgramDiffHunk[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      i++;
      j++;
    } else if ((dp[i + 1]![j] ?? 0) >= (dp[i]![j + 1] ?? 0)) {
      hunks.push({ type: "remove", oldLine: i + 1, text: oldLines[i]! });
      i++;
    } else {
      hunks.push({ type: "add", newLine: j + 1, text: newLines[j]! });
      j++;
    }
  }
  while (i < m) {
    hunks.push({ type: "remove", oldLine: i + 1, text: oldLines[i]! });
    i++;
  }
  while (j < n) {
    hunks.push({ type: "add", newLine: j + 1, text: newLines[j]! });
    j++;
  }
  return hunks;
}

export function diffBackups(
  oldBackup: ParsedBackup,
  newBackup: ParsedBackup,
  options?: DiffOptions
): BackupDiff {
  const minMm = options?.minMm ?? 0;
  const minDeg = options?.minDeg ?? 0;
  const includePrograms = options?.includePrograms ?? true;
  const includeSignals = options?.includeSignals ?? true;
  const includeVariables = options?.includeVariables ?? true;

  // --- TRANS diff ---
  const oldTransMap = new Map(oldBackup.transPoints.map((p) => [p.name.toLowerCase(), p]));
  const newTransMap = new Map(newBackup.transPoints.map((p) => [p.name.toLowerCase(), p]));
  const transAdded = newBackup.transPoints.filter((p) => !oldTransMap.has(p.name.toLowerCase()));
  const transRemoved = oldBackup.transPoints.filter((p) => !newTransMap.has(p.name.toLowerCase()));
  const transModified: PointDelta[] = [];

  for (const newPoint of newBackup.transPoints) {
    const oldPoint = oldTransMap.get(newPoint.name.toLowerCase());
    if (!oldPoint) continue;
    const dx = round(newPoint.x - oldPoint.x);
    const dy = round(newPoint.y - oldPoint.y);
    const dz = round(newPoint.z - oldPoint.z);
    const deltaMm = round(Math.hypot(dx, dy, dz));
    const dO = round(newPoint.o - oldPoint.o);
    const dA = round(newPoint.a - oldPoint.a);
    const dT = round(newPoint.t - oldPoint.t);
    const maxAngleDeg = round(Math.max(Math.abs(dO), Math.abs(dA), Math.abs(dT)));

    const changed = deltaMm > EPSILON || maxAngleDeg > EPSILON;
    const meetsThreshold = deltaMm >= minMm - EPSILON || maxAngleDeg >= minDeg - EPSILON;
    if (changed && meetsThreshold) {
      transModified.push({
        name: newPoint.name,
        oldPoint,
        newPoint,
        dx,
        dy,
        dz,
        deltaMm,
        dO,
        dA,
        dT,
        maxAngleDeg
      });
    }
  }
  transModified.sort((a, b) => b.deltaMm - a.deltaMm || b.maxAngleDeg - a.maxAngleDeg);

  // --- JOINTS diff ---
  const oldJointMap = new Map(oldBackup.jointPoses.map((p) => [p.name.toLowerCase(), p]));
  const newJointMap = new Map(newBackup.jointPoses.map((p) => [p.name.toLowerCase(), p]));
  const jointsAdded = newBackup.jointPoses.filter((p) => !oldJointMap.has(p.name.toLowerCase()));
  const jointsRemoved = oldBackup.jointPoses.filter((p) => !newJointMap.has(p.name.toLowerCase()));
  const jointsModified: JointDelta[] = [];

  for (const newPose of newBackup.jointPoses) {
    const oldPose = oldJointMap.get(newPose.name.toLowerCase());
    if (!oldPose) continue;
    const axisCount = Math.max(oldPose.axes.length, newPose.axes.length);
    const deltas: number[] = [];
    let maxJointDeg = 0;
    for (let k = 0; k < axisCount; k++) {
      const d = round((newPose.axes[k] ?? 0) - (oldPose.axes[k] ?? 0));
      deltas.push(d);
      if (Math.abs(d) > maxJointDeg) maxJointDeg = Math.abs(d);
    }
    maxJointDeg = round(maxJointDeg);
    if (maxJointDeg > EPSILON && maxJointDeg >= minDeg - EPSILON) {
      jointsModified.push({ name: newPose.name, oldPose, newPose, deltas, maxJointDeg });
    }
  }

  // --- SIGNALS diff ---
  const commentsAdded = [];
  const commentsRemoved = [];
  const commentsModified: SignalCommentChange[] = [];
  const usedAdded: number[] = [];
  const usedRemoved: number[] = [];

  if (includeSignals) {
    const oldCommentMap = new Map(oldBackup.signalComments.map((c) => [c.signal, c]));
    const newCommentMap = new Map(newBackup.signalComments.map((c) => [c.signal, c]));

    for (const nc of newBackup.signalComments) {
      const oc = oldCommentMap.get(nc.signal);
      if (!oc) {
        commentsAdded.push(nc);
      } else if (oc.comment !== nc.comment) {
        commentsModified.push({
          signal: nc.signal,
          category: nc.category,
          oldComment: oc.comment,
          newComment: nc.comment
        });
      }
    }
    for (const oc of oldBackup.signalComments) {
      if (!newCommentMap.has(oc.signal)) {
        commentsRemoved.push(oc);
      }
    }

    const oldUsed = collectUsedSignals(oldBackup);
    const newUsed = collectUsedSignals(newBackup);
    for (const sig of newUsed) {
      if (!oldUsed.has(sig)) usedAdded.push(sig);
    }
    for (const sig of oldUsed) {
      if (!newUsed.has(sig)) usedRemoved.push(sig);
    }
    usedAdded.sort((a, b) => a - b);
    usedRemoved.sort((a, b) => a - b);
  }

  // --- VARIABLES diff ---
  const realsAdded = [];
  const realsRemoved = [];
  const realsModified: VariableChange[] = [];
  const stringsAdded = [];
  const stringsRemoved = [];
  const stringsModified: VariableChange[] = [];

  if (includeVariables) {
    const oldRealMap = new Map(oldBackup.reals.map((r) => [r.name.toLowerCase(), r]));
    const newRealMap = new Map(newBackup.reals.map((r) => [r.name.toLowerCase(), r]));
    for (const nr of newBackup.reals) {
      const or = oldRealMap.get(nr.name.toLowerCase());
      if (!or) realsAdded.push(nr);
      else if (or.rawValue !== nr.rawValue) {
        realsModified.push({ name: nr.name, oldValue: or.rawValue, newValue: nr.rawValue });
      }
    }
    for (const or of oldBackup.reals) {
      if (!newRealMap.has(or.name.toLowerCase())) realsRemoved.push(or);
    }

    const oldStrMap = new Map(oldBackup.strings.map((s) => [s.name.toLowerCase(), s]));
    const newStrMap = new Map(newBackup.strings.map((s) => [s.name.toLowerCase(), s]));
    for (const ns of newBackup.strings) {
      const os = oldStrMap.get(ns.name.toLowerCase());
      if (!os) stringsAdded.push(ns);
      else if (os.value !== ns.value) {
        stringsModified.push({ name: ns.name, oldValue: os.value, newValue: ns.value });
      }
    }
    for (const os of oldBackup.strings) {
      if (!newStrMap.has(os.name.toLowerCase())) stringsRemoved.push(os);
    }
  }

  // --- PROGRAMS diff ---
  const programsAdded: string[] = [];
  const programsRemoved: string[] = [];
  const programsModified: ProgramDiffEntry[] = [];

  if (includePrograms) {
    const oldProgMap = new Map(oldBackup.programs.map((p) => [p.name.toLowerCase(), p]));
    const newProgMap = new Map(newBackup.programs.map((p) => [p.name.toLowerCase(), p]));

    for (const np of newBackup.programs) {
      const op = oldProgMap.get(np.name.toLowerCase());
      if (!op) {
        programsAdded.push(np.name);
        continue;
      }
      const same =
        op.lines.length === np.lines.length &&
        op.lines.every((line, idx) => line === np.lines[idx]);
      if (!same) {
        const hunks = computeLineDiff(op.lines, np.lines);
        programsModified.push({
          name: np.name,
          addedCount: hunks.filter((h) => h.type === "add").length,
          removedCount: hunks.filter((h) => h.type === "remove").length,
          hunks
        });
      }
    }
    for (const op of oldBackup.programs) {
      if (!newProgMap.has(op.name.toLowerCase())) {
        programsRemoved.push(op.name);
      }
    }
  }

  return {
    trans: {
      added: transAdded,
      removed: transRemoved,
      modified: transModified
    },
    joints: {
      added: jointsAdded,
      removed: jointsRemoved,
      modified: jointsModified
    },
    signals: {
      commentsAdded,
      commentsRemoved,
      commentsModified,
      usedAdded,
      usedRemoved
    },
    variables: {
      realsAdded,
      realsRemoved,
      realsModified,
      stringsAdded,
      stringsRemoved,
      stringsModified
    },
    programs: {
      added: programsAdded,
      removed: programsRemoved,
      modified: programsModified
    }
  };
}
