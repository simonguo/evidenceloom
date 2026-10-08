import { afterEach, expect, it, vi } from "vitest";
import { identityFixture } from "@/features/source-identity/fixtures/fictional-identity";
import { numericFixture } from "@/features/numeric-review/fixtures/fictional-numeric";
import { targetMemoryTask } from "@/features/memory/fixtures/target-memory";
import { saveTasks, saveVerifiedTasks } from "./local-storage";
import { verifyResearchTasks } from "./verify-research-tasks";
import type { AnalysisTask } from "@/lib/types";

vi.mock("./verify-research-tasks", () => ({ verifyResearchTasks: vi.fn() }));
afterEach(() => { window.localStorage.clear(); vi.clearAllMocks(); });

it.each([
  ["numeric review", numericFixture], ["request identity", identityFixture], ["research memory", targetMemoryTask],
] as const)("rechecks newly saved %s authority after asynchronous verification", async (_name, fixture) => {
  window.localStorage.clear();
  const task = fixture(), stale = structuredClone(task);
  stale.reportVersions[0].decision = task.reportVersions[0].decision === "Buy" ? "Sell" : "Buy";
  let finish!: (tasks: AnalysisTask[]) => void;
  vi.mocked(verifyResearchTasks).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const pending = saveVerifiedTasks([stale]);
  const rejected = expect(pending).rejects.toThrow("reference_mismatch");
  // Another save commits while verification is still pending.
  saveTasks([task]);
  const durable = window.localStorage.getItem("evidenceloom.analysisTasks.v1");
  finish([stale]);
  await rejected;
  expect(window.localStorage.getItem("evidenceloom.analysisTasks.v1")).toBe(durable);
});
