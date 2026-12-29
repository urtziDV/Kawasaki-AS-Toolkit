import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { startStudioServer } from "../server.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");

describe("studio HTTP server", () => {
  it("serves UI, enforces CSRF token on POST, and handles all API routes", async () => {
    const handle = await startStudioServer({ port: 0, repoRoot, initialTab: "setup" });
    try {
      const htmlRes = await fetch(`${handle.url}/`);
      expect(htmlRes.status).toBe(200);
      const html = await htmlRes.text();
      expect(html).toContain("Kawasaki AS Toolkit");
      expect(html).toContain(handle.token);

      const sysRes = await fetch(`${handle.url}/api/system`);
      expect(sysRes.status).toBe(200);
      const sys = (await sysRes.json()) as { version: string; clients: unknown[] };
      expect(sys.version).toBe("0.1.0");
      expect(sys.clients.length).toBeGreaterThanOrEqual(10);

      // Missing token must be rejected with 403
      const blocked = await fetch(`${handle.url}/api/inspect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "" })
      });
      expect(blocked.status).toBe(403);

      const headers = {
        "Content-Type": "application/json",
        "X-Kawasaki-Token": handle.token
      };

      const d1 = (await (await fetch(`${handle.url}/api/demo/day1`)).json()) as { content: string };
      const d2 = (await (await fetch(`${handle.url}/api/demo/day2`)).json()) as { content: string };
      const buggy = (await (await fetch(`${handle.url}/api/demo/buggy`)).json()) as { content: string };
      const plc = (await (await fetch(`${handle.url}/api/demo/plc`)).json()) as { content: string };

      const insp = (await (await fetch(`${handle.url}/api/inspect`, {
        method: "POST",
        headers,
        body: JSON.stringify({ content: d1.content })
      })).json()) as { summary: { metadata: { robotModel: string } } };
      expect(insp.summary.metadata.robotModel).toBe("BX200L-B001");

      const prog = (await (await fetch(`${handle.url}/api/program`, {
        method: "POST",
        headers,
        body: JSON.stringify({ content: d1.content, programName: "pick_part" })
      })).json()) as { name: string; lines: unknown[] };
      expect(prog.name).toBe("pick_part");
      expect(prog.lines.length).toBeGreaterThan(0);

      const diff = (await (await fetch(`${handle.url}/api/diff`, {
        method: "POST",
        headers,
        body: JSON.stringify({ oldContent: d1.content, newContent: d2.content, minMm: 1.0, minDeg: 1.0 })
      })).json()) as { trans: { modified: unknown[] } };
      expect(diff.trans.modified).toHaveLength(1);

      const audit = (await (await fetch(`${handle.url}/api/audit`, {
        method: "POST",
        headers,
        body: JSON.stringify({ content: buggy.content })
      })).json()) as { counts: { error: number } };
      expect(audit.counts.error).toBeGreaterThan(0);

      const trace = (await (await fetch(`${handle.url}/api/trace`, {
        method: "POST",
        headers,
        body: JSON.stringify({ content: d1.content, query: "1020" })
      })).json()) as { matches: { bitsReferences: unknown[] }[] };
      expect(trace.matches[0]?.bitsReferences).toHaveLength(1);

      const plcRes = (await (await fetch(`${handle.url}/api/check-plc`, {
        method: "POST",
        headers,
        body: JSON.stringify({ backupContent: d1.content, csvContent: plc.content })
      })).json()) as { directionMismatches: unknown[]; bitsMismatches: unknown[] };
      expect(plcRes.directionMismatches).toHaveLength(1);
      expect(plcRes.bitsMismatches).toHaveLength(1);
    } finally {
      await handle.close();
    }
  });
});
