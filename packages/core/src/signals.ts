import type { SignalCategory, SignalLimits } from "./types.js";

export const DEFAULT_SIGNAL_LIMITS: SignalLimits = {
  maxOutputs: 512,
  maxInputs: 512,
  maxInternals: 512
};

export function classifySignal(signal: number): SignalCategory {
  const abs = Math.abs(signal);
  if (abs >= 1 && abs <= 999) return "output";
  if (abs >= 1001 && abs <= 1999) return "input";
  if (abs >= 2001 && abs <= 2999) return "internal";
  if (abs >= 3001 && abs <= 3999) return "dedicated";
  return "unknown";
}

export function formatSignalKey(signal: number): string {
  const abs = Math.abs(signal);
  const category = classifySignal(abs);
  switch (category) {
    case "output":
      return `OX${abs}`;
    case "input":
      return `WX${abs}`;
    case "internal":
      return `INT${abs}`;
    default:
      return String(abs);
  }
}

export function isSignalInRange(signal: number, limits: SignalLimits): boolean {
  const abs = Math.abs(signal);
  if (!Number.isInteger(abs) || abs <= 0) return false;
  if (abs >= 1 && abs <= 999) return abs <= limits.maxOutputs;
  if (abs >= 1001 && abs <= 1999) return abs <= 1000 + limits.maxInputs;
  if (abs >= 2001 && abs <= 2999) return abs <= 2000 + limits.maxInternals;
  return false;
}

export function signalCategoryBounds(
  category: SignalCategory,
  limits: SignalLimits
): { min: number; max: number } | undefined {
  switch (category) {
    case "output":
      return { min: 1, max: limits.maxOutputs };
    case "input":
      return { min: 1001, max: 1000 + limits.maxInputs };
    case "internal":
      return { min: 2001, max: 2000 + limits.maxInternals };
    default:
      return undefined;
  }
}

export function parseSignalToken(raw: string): { signal: number; width?: number; prefix?: string } | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  // Range format: 17..24, 17-24, OX17..OX24, WX1017-WX1024
  const rangeMatch = /^(OX|WX|INT)?\s*(\d+)\s*(?:\.\.|-)\s*(?:OX|WX|INT)?\s*(\d+)$/i.exec(trimmed);
  if (rangeMatch && rangeMatch[2] && rangeMatch[3]) {
    const start = Number.parseInt(rangeMatch[2], 10);
    const end = Number.parseInt(rangeMatch[3], 10);
    if (Number.isInteger(start) && Number.isInteger(end) && end >= start) {
      return {
        signal: start,
        width: end - start + 1,
        prefix: rangeMatch[1]?.toUpperCase()
      };
    }
    return undefined;
  }

  // Single token: OX1, WX1001, INT2001, or plain 1001
  const singleMatch = /^(OX|WX|INT)?\s*(\d+)$/i.exec(trimmed);
  if (singleMatch && singleMatch[2]) {
    const signal = Number.parseInt(singleMatch[2], 10);
    if (Number.isInteger(signal) && signal > 0) {
      return {
        signal,
        prefix: singleMatch[1]?.toUpperCase()
      };
    }
  }

  return undefined;
}
