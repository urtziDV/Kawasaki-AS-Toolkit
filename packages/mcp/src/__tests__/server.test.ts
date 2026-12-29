import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { createKawasakiMcpServer } from "../server.js";

const fixturesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../fixtures");

function parseToolJson(result: { content: unknown[] }): Record<string, unknown> {
  const first = result.content[0] as { type: string; text: string };
  return JSON.parse(first.text) as Record<string, unknown>;
}

describe("kawasaki-as-mcp server", () => {
  it("lists all 7 tools and executes each against fixtures", async () => {
    const server = createKawasakiMcpServer();
    const client = new Client({ name: "test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const list = await client.listTools();
      const names = list.tools.map((t) => t.name).sort();
      expect(names).toEqual([
        "audit_program",
        "check_plc_io",
        "diff_backups",
        "diff_points",
        "get_program_source",
        "inspect_backup",
        "trace_signal"
      ]);

      const day1 = path.join(fixturesDir, "e_series_day1.as");
      const day2 = path.join(fixturesDir, "e_series_day2.as");
      const buggy = path.join(fixturesDir, "f_series_buggy.as");
      const plcCsv = path.join(fixturesDir, "plc_io_tia.csv");

      const inspectRes = await client.callTool({ name: "inspect_backup", arguments: { filePath: day1 } });
      expect((parseToolJson(inspectRes).metadata as { robotModel: string }).robotModel).toBe("BX200L-B001");

      const progRes = await client.callTool({
        name: "get_program_source",
        arguments: { filePath: day1, programName: "pick_part" }
      });
      expect(parseToolJson(progRes).name).toBe("pick_part");

      const traceRes = await client.callTool({
        name: "trace_signal",
        arguments: { filePath: day1, query: "Gripper" }
      });
      expect((parseToolJson(traceRes).matches as unknown[]).length).toBe(2);

      const auditRes = await client.callTool({
        name: "audit_program",
        arguments: { filePath: buggy, minSeverity: "error" }
      });
      expect((parseToolJson(auditRes).counts as { error: number }).error).toBeGreaterThan(0);

      const diffPtsRes = await client.callTool({
        name: "diff_points",
        arguments: { oldFilePath: day1, newFilePath: day2, minMm: 1.0, minDeg: 1.0 }
      });
      expect(((parseToolJson(diffPtsRes).trans as { modified: unknown[] }).modified).length).toBe(1);

      const diffAllRes = await client.callTool({
        name: "diff_backups",
        arguments: { oldFilePath: day1, newFilePath: day2 }
      });
      expect(((parseToolJson(diffAllRes).programs as { modified: unknown[] }).modified).length).toBe(1);

      const plcRes = await client.callTool({
        name: "check_plc_io",
        arguments: { backupPath: day1, plcCsvPath: plcCsv }
      });
      expect((parseToolJson(plcRes).directionMismatches as unknown[]).length).toBe(1);

      // Graceful error on missing file
      const missingRes = await client.callTool({
        name: "inspect_backup",
        arguments: { filePath: path.join(fixturesDir, "does_not_exist.as") }
      });
      expect(missingRes.isError).toBe(true);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });
});
