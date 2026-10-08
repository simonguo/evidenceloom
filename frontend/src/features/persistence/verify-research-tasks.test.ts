import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalysisTask } from "@/lib/types";
import { verifyTaskEvidence } from "@/features/evidence/lib/validation";
import { verifyMemoryTasks } from "@/features/memory/lib/tasks";
import { verifyReadinessTasks } from "@/features/research-readiness/lib/validation";
import { verifyNumericTasks } from "@/features/numeric-review/lib/tasks";
import { verifyIdentityTasks } from "@/features/source-identity/lib/tasks";
import { memoryTask } from "@/features/memory/fixtures/test-data";
import { numericFixture } from "@/features/numeric-review/fixtures/fictional-numeric";
import { readinessFixture } from "@/features/research-readiness/fixtures/test-data";
import { identityFixture } from "@/features/source-identity/fixtures/fictional-identity";
import { verifyResearchTasks } from "./verify-research-tasks";
import { normalizeTaskRuntimeState } from "./restore-task-runtime";

async function originalPipeline(tasks: AnalysisTask[]) {
  return verifyIdentityTasks(await verifyNumericTasks(await verifyReadinessTasks(await verifyMemoryTasks(await Promise.all(tasks.map(verifyTaskEvidence))))));
}

describe("research task hydration", () => {
  beforeEach(() => vi.stubGlobal("crypto", webcrypto));
  afterEach(() => vi.unstubAllGlobals());

  it("restores runtime state before the full validation pipeline without changing retained report or log content", async () => {
    const running = memoryTask(), failed = numericFixture(), legacy = identityFixture();
    running.status = "running"; running.agentStatuses = { "Market Analyst": "in_progress", "News Analyst": "completed" };
    failed.status = "error"; failed.agentStatuses = { "Market Analyst": "in_progress" };
    legacy.status = "completed"; legacy.reportVersions = []; legacy.decision = "";
    legacy.reportSections.final_trade_decision = "Final rating: BUY";
    const tasks = [running, failed, legacy], original = structuredClone(tasks), restoredAt = "2026-10-08T00:00:00.000Z";
    const expected = await originalPipeline(tasks.map(task => normalizeTaskRuntimeState(task, restoredAt)));
    const pending = verifyResearchTasks(tasks, restoredAt);
    running.logs[0].message = "Later caller edit";
    const result = await pending;
    expect(result).toEqual(expected);
    expect(result[0].status).toBe("stopped"); expect(result[0].updatedAt).toBe(restoredAt);
    expect(result[0].agentStatuses).toEqual({ "Market Analyst": "error", "News Analyst": "completed" });
    expect(result[1].status).toBe("error"); expect(result[1].agentStatuses["Market Analyst"]).toBe("error");
    expect(result[2].decision).toBe("Buy"); expect(result[2].reportVersions).toHaveLength(1);
    expect(result[0].logs).toEqual(original[0].logs);
    expect(result[0].reportVersions).toEqual(expected[0].reportVersions);
  });

  it("preserves all validation outcomes, saved research and logs", async () => {
    for (const task of [memoryTask(), numericFixture(), await readinessFixture(), identityFixture()]) {
      const expected = await originalPipeline([structuredClone(task)]);
      expect(await verifyResearchTasks([task])).toEqual(expected);
    }
  });

  it("captures logs and research before an asynchronous verification can observe later edits", async () => {
    const task = memoryTask(), original = structuredClone(task);
    const pending = verifyResearchTasks([task]);
    task.logs[0].message = "Later log edit";
    task.reportSections.final_trade_decision = "Later report edit";
    task.reportVersions[0].reportSections.final_trade_decision = "Later version edit";
    const result = await pending;
    expect(result).toEqual(await originalPipeline([original]));
    expect(result[0].logs).not.toBe(task.logs);
    result[0].logs[0].message = "Edit returned log";
    expect(task.logs[0].message).toBe("Later log edit");
  });

  it("rejects conflicting duplicate version cores within the same task while retaining distinct versions", async () => {
    for (const [task, marker] of [
      [memoryTask(), "memoryValidation"], [numericFixture(false), "numericValidation"],
      [identityFixture(), "identityValidation"],
    ] as const) {
      const duplicate = structuredClone(task.reportVersions[0]);
      duplicate.stats.llmCalls += 1;
      task.reportVersions.push(duplicate);
      const before = structuredClone(task);
      const [conflicted] = await verifyResearchTasks([task]);
      expect(conflicted.reportVersions.filter(version => version.id === duplicate.id)
        .every(version => version[marker]?.status === "invalid")).toBe(true);
      expect(task).toEqual(before);
      duplicate.id += "-distinct";
      const [distinct] = await verifyResearchTasks([task]);
      expect(distinct.reportVersions.filter(version => version.id === duplicate.id || version.id === task.reportVersions[0].id)
        .every(version => version[marker] === undefined)).toBe(true);
    }
  });

  it("still rejects corrupted evidence and conflicts between saved versions across tasks", async () => {
    const first = memoryTask(), conflicting = structuredClone(first);
    conflicting.id = "different-task-owner";
    conflicting.reportVersions[0].reportSections.market_report = "Changed saved version";
    const corrupted = numericFixture();
    corrupted.evidenceBundle!.bundle_sha256 = "0".repeat(64);
    const tasks = [first, conflicting, corrupted];
    const result = await verifyResearchTasks(tasks);
    expect(result).toEqual(await originalPipeline(structuredClone(tasks)));
    expect(result[0].reportVersions[0].memoryValidation?.status).toBe("invalid");
    expect(result[1].reportVersions[0].memoryValidation?.status).toBe("invalid");
    expect(result[2].evidenceValidation?.status).toBe("invalid");
  });
});
