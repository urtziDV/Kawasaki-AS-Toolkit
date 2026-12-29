export type LineEnding = "\r\n" | "\n";

export type SectionKind =
  | "robotdata"
  | "sysdata"
  | "auxdata"
  | "sig_comment"
  | "program"
  | "trans"
  | "joints"
  | "reals"
  | "strings"
  | "integers"
  | "inter_panel_d"
  | "inter_panel_title"
  | "inter_panel_color_d"
  | "netconf"
  | "ide_cmt"
  | "other";

export type ControllerSeries = "E" | "F" | "D" | "C" | "Unknown";

export type SignalCategory = "output" | "input" | "internal" | "dedicated" | "unknown";

export type SignalAccess =
  | "read"
  | "write"
  | "wait"
  | "bits_read"
  | "bits_write"
  | "ifp";

export type DiagnosticSeverity = "error" | "warning" | "info";

export interface SignalLimits {
  maxOutputs: number;
  maxInputs: number;
  maxInternals: number;
}

export interface ControllerMetadata {
  robotModel?: string;
  controllerSeries: ControllerSeries;
  softwareVersion?: string;
  servoVersion?: string;
  cpuBoardType?: string;
  fieldbus?: string;
  safetyController?: string;
  projectName?: string;
  robotCount?: number;
  systemName?: string;
  axesCount?: number;
  signalLimits: SignalLimits;
}

export interface DedicatedSignal {
  name: string;
  direction: "input" | "output";
  enabled: boolean;
  signal: number;
  lineNumber: number;
}

export interface IntegerVar {
  name: string;
  rawValue: string;
  value?: number;
  lineNumber: number;
}

export interface IfpVarRef {
  varName: string;
  lineNumber: number;
  rawLine: string;
}

export interface RawSection {
  index: number;
  kind: SectionKind;
  headerLine: string;
  endLine: string;
  name?: string;
  bodyLines: string[];
  rawLines: string[];
  interSectionGapAfter: string[];
  startLineNumber: number;
  endLineNumber: number;
}

export interface SignalComment {
  signal: number;
  category: SignalCategory;
  rawKey: string;
  comment: string;
  lineNumber: number;
}

export interface TransPoint {
  name: string;
  x: number;
  y: number;
  z: number;
  o: number;
  a: number;
  t: number;
  comment?: string;
  lineNumber: number;
}

export interface JointPose {
  name: string;
  axes: number[];
  comment?: string;
  lineNumber: number;
}

export interface RealVar {
  name: string;
  rawValue: string;
  value?: number;
  lineNumber: number;
}

export interface StringVar {
  name: string;
  value: string;
  lineNumber: number;
}

export interface SignalRef {
  signal: number;
  bitWidth?: number;
  negated: boolean;
  access: SignalAccess;
  symbolName?: string;
  program?: string;
  lineNumber: number;
  rawLine: string;
}

export interface ProgramCall {
  target: string;
  lineNumber: number;
  kind: "call" | "pcexecute";
  rawLine: string;
}

export interface ProgramGoto {
  label: string;
  lineNumber: number;
  rawLine: string;
}

export interface ProgramLabel {
  label: string;
  lineNumber: number;
}

export interface ProgramMotion {
  instruction: string;
  target?: string;
  lineNumber: number;
  rawLine: string;
}

export interface FrameChange {
  kind: "tool" | "base";
  value: string;
  lineNumber: number;
  rawLine: string;
}

export interface ParsedProgram {
  name: string;
  params: string[];
  isPcProgram: boolean;
  isLocalProgram: boolean;
  isProtected: boolean;
  startLineNumber: number;
  endLineNumber: number;
  lines: string[];
  calls: ProgramCall[];
  gotos: ProgramGoto[];
  labels: ProgramLabel[];
  signalRefs: SignalRef[];
  motions: ProgramMotion[];
  frameChanges: FrameChange[];
  localVars: Set<string>;
  assignedPoints: Set<string>;
  assignedVars: Set<string>;
  referencedIdentifiers: Map<string, number[]>;
}

export interface IfpSignalRef {
  signal: number;
  lineNumber: number;
  rawLine: string;
}

export interface IfpProgramRef {
  programName: string;
  lineNumber: number;
  rawLine: string;
}

export interface ParsedBackup {
  lineEnding: LineEnding;
  hasTrailingNewline: boolean;
  totalLines: number;
  preambleLines: string[];
  sections: RawSection[];
  metadata: ControllerMetadata;
  programs: ParsedProgram[];
  transPoints: TransPoint[];
  jointPoses: JointPose[];
  reals: RealVar[];
  integers: IntegerVar[];
  strings: StringVar[];
  signalComments: SignalComment[];
  dedicatedSignals: DedicatedSignal[];
  ifpSignalRefs: IfpSignalRef[];
  ifpProgramRefs: IfpProgramRef[];
  ifpVarRefs: IfpVarRef[];
}

export interface ParseOptions {
  signalLimits?: Partial<SignalLimits>;
}

export interface SplitManifestEntry {
  file: string;
  kind: SectionKind;
  name?: string;
  interSectionGapAfter: string[];
}

export interface SplitManifest {
  formatVersion: 1;
  lineEnding: LineEnding;
  hasTrailingNewline: boolean;
  preambleLines: string[];
  originalSha256: string;
  entries: SplitManifestEntry[];
}

export interface VirtualFile {
  path: string;
  content: string;
}

export interface SplitResult {
  outDir: string;
  manifestPath: string;
  fileCount: number;
  originalSha256: string;
  verifiedRoundTrip: boolean;
  roundTripSha256?: string;
}

export interface MergeResult {
  outFilePath: string;
  fileCount: number;
  sha256: string;
  matchesOriginalSha256: boolean;
}

export interface PointDelta {
  name: string;
  oldPoint: TransPoint;
  newPoint: TransPoint;
  dx: number;
  dy: number;
  dz: number;
  deltaMm: number;
  dO: number;
  dA: number;
  dT: number;
  maxAngleDeg: number;
}

export interface JointDelta {
  name: string;
  oldPose: JointPose;
  newPose: JointPose;
  deltas: number[];
  maxJointDeg: number;
}

export interface SignalCommentChange {
  signal: number;
  category: SignalCategory;
  oldComment: string;
  newComment: string;
}

export interface VariableChange {
  name: string;
  oldValue: string;
  newValue: string;
}

export interface ProgramDiffHunk {
  type: "add" | "remove";
  oldLine?: number;
  newLine?: number;
  text: string;
}

export interface ProgramDiffEntry {
  name: string;
  addedCount: number;
  removedCount: number;
  hunks: ProgramDiffHunk[];
}

export interface DiffOptions {
  minMm?: number;
  minDeg?: number;
  includePrograms?: boolean;
  includeSignals?: boolean;
  includeVariables?: boolean;
}

export interface BackupDiff {
  trans: {
    added: TransPoint[];
    removed: TransPoint[];
    modified: PointDelta[];
  };
  joints: {
    added: JointPose[];
    removed: JointPose[];
    modified: JointDelta[];
  };
  signals: {
    commentsAdded: SignalComment[];
    commentsRemoved: SignalComment[];
    commentsModified: SignalCommentChange[];
    usedAdded: number[];
    usedRemoved: number[];
  };
  variables: {
    realsAdded: RealVar[];
    realsRemoved: RealVar[];
    realsModified: VariableChange[];
    stringsAdded: StringVar[];
    stringsRemoved: StringVar[];
    stringsModified: VariableChange[];
  };
  programs: {
    added: string[];
    removed: string[];
    modified: ProgramDiffEntry[];
  };
}

export interface LintDiagnostic {
  ruleId: string;
  severity: DiagnosticSeverity;
  message: string;
  program?: string;
  section?: string;
  lineNumber?: number;
  rawLine?: string;
}

export interface AuditOptions {
  programName?: string;
  minSeverity?: DiagnosticSeverity;
  signalLimits?: Partial<SignalLimits>;
  disabledRules?: string[];
}

export interface AuditResult {
  diagnostics: LintDiagnostic[];
  counts: {
    error: number;
    warning: number;
    info: number;
    total: number;
  };
  limitsUsed: SignalLimits;
}

export interface BackupProgramSummary {
  name: string;
  params: string[];
  isPcProgram: boolean;
  isLocalProgram: boolean;
  isProtected: boolean;
  lineCount: number;
  startLineNumber: number;
  endLineNumber: number;
  callCount: number;
  motionCount: number;
  signalRefCount: number;
}

export interface BackupSectionSummary {
  index: number;
  kind: SectionKind;
  name?: string;
  startLineNumber: number;
  endLineNumber: number;
  lineCount: number;
}

export interface BackupSummary {
  metadata: ControllerMetadata;
  lineEnding: "CRLF" | "LF";
  hasTrailingNewline: boolean;
  totalLines: number;
  sectionCount: number;
  sections: BackupSectionSummary[];
  programs: BackupProgramSummary[];
  counts: {
    programs: number;
    localPrograms: number;
    pcPrograms: number;
    transPoints: number;
    jointPoses: number;
    reals: number;
    integers: number;
    strings: number;
    signalComments: number;
    dedicatedSignals: number;
    ifpSignalRefs: number;
    ifpProgramRefs: number;
  };
}

export interface SignalTraceEntry {
  signal: number;
  category: SignalCategory;
  formattedKey: string;
  comment?: string;
  symbolicNames: string[];
  dedicatedSignal?: DedicatedSignal;
  references: SignalRef[];
  bitsReferences: SignalRef[];
  ifpReferences: IfpSignalRef[];
}

export interface SignalTraceResult {
  query: string;
  mode: "signal" | "comment_search";
  matches: SignalTraceEntry[];
}

export type PlcDirection = "plc_to_robot" | "robot_to_plc" | "internal" | "unknown";

export interface PlcIoRow {
  rowNumber: number;
  name: string;
  plcAddress?: string;
  direction: PlcDirection;
  rawSignal: string;
  signal: number;
  width: number;
  comment?: string;
}

export interface PlcCheckMatch {
  row: PlcIoRow;
  robotCategory: SignalCategory;
  robotComment?: string;
  usageCount: number;
}

export interface PlcDirectionMismatch {
  row: PlcIoRow;
  robotCategory: SignalCategory;
  reason: string;
}

export interface PlcBitsMismatch {
  row: PlcIoRow;
  asSignal: number;
  asBitWidth: number;
  program?: string;
  lineNumber: number;
  reason: string;
}

export interface PlcCommentDiscrepancy {
  row: PlcIoRow;
  plcText: string;
  robotComment: string;
}

export interface RobotSignalOnly {
  signal: number;
  category: SignalCategory;
  formattedKey: string;
  comment?: string;
  usageCount: number;
}

export interface PlcCheckResult {
  totalPlcRows: number;
  matches: PlcCheckMatch[];
  directionMismatches: PlcDirectionMismatch[];
  bitsMismatches: PlcBitsMismatch[];
  missingInRobot: PlcIoRow[];
  missingInPlc: RobotSignalOnly[];
  commentDiscrepancies: PlcCommentDiscrepancy[];
}
