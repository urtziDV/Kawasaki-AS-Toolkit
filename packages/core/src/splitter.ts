import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseBackup } from "./parser.js";
import type {
  MergeResult,
  RawSection,
  SplitManifest,
  SplitManifestEntry,
  SplitResult,
  VirtualFile
} from "./types.js";

function sha256Hex(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

function sanitizeFileBase(name: string): string {
  return name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .replace(/\s+/g, "_")
    .replace(/\.+$/, "") || "section";
}

function headerSectionBase(headerLine: string): string {
  const token = headerLine.trim().replace(/^\./, "").split(/\s+/)[0] ?? "section";
  return sanitizeFileBase(token.replace(/\.$/, "").toLowerCase());
}

function targetRelativePath(section: RawSection, usedLowerPaths: Set<string>): string {
  let folder: string;
  let baseName: string;

  switch (section.kind) {
    case "program":
      folder = /^\.LOCAL_PROGRAM\b/i.test(section.headerLine.trim())
        ? "programs/local"
        : "programs";
      baseName = sanitizeFileBase(section.name ?? `program_${section.index}`);
      break;
    case "trans":
      folder = "locations";
      baseName = "trans";
      break;
    case "joints":
      folder = "locations";
      baseName = "joints";
      break;
    case "reals":
      folder = "variables";
      baseName = "reals";
      break;
    case "strings":
      folder = "variables";
      baseName = "strings";
      break;
    case "integers":
      folder = "variables";
      baseName = "integers";
      break;
    case "sig_comment":
      folder = "signals";
      baseName = "sig_comment";
      break;
    case "inter_panel_d":
    case "inter_panel_title":
    case "inter_panel_color_d":
      folder = "interface_panel";
      baseName = headerSectionBase(section.headerLine);
      break;
    case "robotdata":
    case "sysdata":
    case "auxdata":
    case "netconf":
    case "ide_cmt":
      folder = "system";
      baseName = headerSectionBase(section.headerLine);
      break;
    default:
      folder = "other";
      baseName = headerSectionBase(section.headerLine);
      break;
  }

  let candidate = `${folder}/${baseName}.as`;
  let suffix = 2;
  while (usedLowerPaths.has(candidate.toLowerCase())) {
    candidate = `${folder}/${baseName}_${suffix}.as`;
    suffix++;
  }
  usedLowerPaths.add(candidate.toLowerCase());
  return candidate;
}

export function splitBackupToVirtualFiles(content: string): {
  manifest: SplitManifest;
  files: VirtualFile[];
  sha256: string;
} {
  const parsed = parseBackup(content);
  const usedLowerPaths = new Set<string>();
  const entries: SplitManifestEntry[] = [];
  const files: VirtualFile[] = [];

  for (const section of parsed.sections) {
    const relPath = targetRelativePath(section, usedLowerPaths);
    const fileContent = section.rawLines.join(parsed.lineEnding);
    files.push({ path: relPath, content: fileContent });
    entries.push({
      file: relPath,
      kind: section.kind,
      name: section.name,
      interSectionGapAfter: section.interSectionGapAfter
    });
  }

  const originalSha256 = sha256Hex(content);
  const manifest: SplitManifest = {
    formatVersion: 1,
    lineEnding: parsed.lineEnding,
    hasTrailingNewline: parsed.hasTrailingNewline,
    preambleLines: parsed.preambleLines,
    originalSha256,
    entries
  };

  return { manifest, files, sha256: originalSha256 };
}

export function mergeVirtualFiles(
  manifest: SplitManifest,
  files: Map<string, string>
): string {
  const outLines: string[] = [...manifest.preambleLines];

  for (const entry of manifest.entries) {
    const rawContent = files.get(entry.file);
    if (rawContent === undefined) {
      throw new Error(`Missing split section file referenced in manifest: ${entry.file}`);
    }
    // Normalize incoming file line endings to avoid Git autocrlf drift
    const normalized = rawContent.replace(/\r\n/g, "\n");
    const sectionLines = normalized.length === 0 ? [] : normalized.split("\n");
    // If someone's editor added a single trailing newline to a split file, preserve exact boundary
    if (sectionLines.length > 0 && sectionLines[sectionLines.length - 1] === "") {
      sectionLines.pop();
    }
    outLines.push(...sectionLines);
    outLines.push(...entry.interSectionGapAfter);
  }

  const joined = outLines.join(manifest.lineEnding);
  return manifest.hasTrailingNewline ? `${joined}${manifest.lineEnding}` : joined;
}

export async function splitBackupToDir(
  backupPath: string,
  outDir: string,
  options?: { verify?: boolean }
): Promise<SplitResult> {
  const content = await readFile(backupPath, "utf8");
  const { manifest, files, sha256 } = splitBackupToVirtualFiles(content);

  let verifiedRoundTrip = false;
  let roundTripSha256: string | undefined;

  if (options?.verify) {
    const fileMap = new Map(files.map((f) => [f.path, f.content]));
    const reassembled = mergeVirtualFiles(manifest, fileMap);
    roundTripSha256 = sha256Hex(reassembled);
    verifiedRoundTrip = roundTripSha256 === sha256;
    if (!verifiedRoundTrip) {
      throw new Error(
        `Round-trip verification failed: expected SHA-256 ${sha256}, got ${roundTripSha256}`
      );
    }
  }

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  for (const file of files) {
    const fullPath = path.join(outDir, ...file.path.split("/"));
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, file.content, "utf8");
  }

  const manifestPath = path.join(outDir, "manifest.json");
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  return {
    outDir,
    manifestPath,
    fileCount: files.length,
    originalSha256: sha256,
    verifiedRoundTrip,
    roundTripSha256
  };
}

export async function mergeBackupFromDir(
  dirPath: string,
  outFilePath: string
): Promise<MergeResult> {
  const manifestPath = path.join(dirPath, "manifest.json");
  const manifestRaw = await readFile(manifestPath, "utf8");
  const manifest = JSON.parse(manifestRaw) as SplitManifest;

  const fileMap = new Map<string, string>();
  for (const entry of manifest.entries) {
    const fullPath = path.join(dirPath, ...entry.file.split("/"));
    const content = await readFile(fullPath, "utf8");
    fileMap.set(entry.file, content);
  }

  const merged = mergeVirtualFiles(manifest, fileMap);
  await mkdir(path.dirname(path.resolve(outFilePath)), { recursive: true });
  await writeFile(outFilePath, merged, "utf8");

  const mergedSha = sha256Hex(merged);
  return {
    outFilePath,
    fileCount: manifest.entries.length,
    sha256: mergedSha,
    matchesOriginalSha256: mergedSha === manifest.originalSha256
  };
}
