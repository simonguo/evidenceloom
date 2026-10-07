import { describe, expect, it } from "vitest";
import type { AnalysisTask } from "@/lib/types";
import { ensureLegacyReportVersion } from "@/features/report-export/lib/versioning";
import { collection, head, runtime, task } from "../test-support/fixtures";
import { readCurrent, readSnapshot, readTask } from "./protocol";

const wire = <T>(value: T): T => JSON.parse(JSON.stringify(value));
function savedTask() {
  return wire(ensureLegacyReportVersion({ ...task(), status: "completed",
    reportSections: { final_trade_decision: "Fictional saved conclusion" },
    logs: [{ id: "fictional-log", type: "system", message: "Original log", timestamp: "2026-01-01T00:00:00.000Z" }],
  }));
}
function snapshot(tasks: AnalysisTask[]) {
  return { recoveryProtocolVersion: 1, coherent: true, tasks,
    storage: { collection, heads: tasks.map(t => ({ ...head, taskId: t.id })), legacyTaskImportAllowed: false },
    journals: [], clearBlockers: [], runtime: runtime() };
}
const readers = {
  task: readTask,
  current: (value: AnalysisTask) => {
    const result = readCurrent({ state: "coherent", storage: { collection, heads: [head] }, head, task: value, journal: null, runtime: runtime() });
    if (result.state !== "coherent" || !result.task) throw new Error("Missing fictional task");
    return result.task;
  },
  snapshot: (value: AnalysisTask) => readSnapshot(snapshot([value])).tasks[0],
};

describe("recovery task isolation at public reader boundaries", () => {
  it.each(Object.entries(readers))("%s preserves saved reports and logs independently of caller mutations", (_name, read) => {
    const input = savedTask(), original = wire(input), result = read(input);
    expect(result).toEqual(original);
    expect(Object.isFrozen(input)).toBe(false);
    input.logs[0].message = "Changed after reading";
    input.reportSections.final_trade_decision = "Changed current conclusion";
    input.reportVersions[0].reportSections.final_trade_decision = "Changed saved conclusion";
    input.stats.llmCalls = 999;
    expect(result).toEqual(original);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.logs[0])).toBe(true);
    expect(Object.isFrozen(result.reportVersions[0].reportSections)).toBe(true);
    expect(Object.isFrozen(result.stats)).toBe(true);
  });
  it.each(Object.entries(readers))("%s still rejects invalid nested values", (_name, read) => {
    const input = savedTask();
    input.stats.elapsedSeconds = Number.NaN;
    expect(() => read(input)).toThrow("acknowledgement could not be verified");
    input.stats.elapsedSeconds = 1;
    input.logs[0].message = "x".repeat(8 * 1024 * 1024 + 1);
    expect(() => read(input)).toThrow("acknowledgement could not be verified");
  });
  it("retains collection-wide identity checks while reading a snapshot", () => {
    const first = savedTask(), second = { ...savedTask(), id: "second-fictional-task" };
    const input = snapshot([first, second]);
    expect(readSnapshot(input).tasks).toEqual(input.tasks);
    input.storage.heads.pop();
    expect(() => readSnapshot(input)).toThrow("acknowledgement could not be verified");
    expect(() => readSnapshot(snapshot([first, first]))).toThrow("acknowledgement could not be verified");
  });
});
