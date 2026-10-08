import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalysisTask } from "@/lib/types";
import { memoryTask } from "@/features/memory/fixtures/test-data";
import { numericFixture } from "@/features/numeric-review/fixtures/fictional-numeric";
import { readinessFixture } from "@/features/research-readiness/fixtures/test-data";
import { identityFixture } from "@/features/source-identity/fixtures/fictional-identity";
import * as verification from "./verify-research-tasks";
import { verifyResearchRequest, type VerificationRequest } from "./research-verification-protocol";
import { verifyResearchInBackground } from "./verify-research-in-background";
import * as restoration from "./restore-task-runtime";

class OwnedWorker {
  static instances: OwnedWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  request!: VerificationRequest;
  terminate = vi.fn();
  constructor() { OwnedWorker.instances.push(this); }
  postMessage(request: VerificationRequest) { this.request = structuredClone(request); }
  reply(data: unknown) { this.onmessage?.({ data } as MessageEvent); }
  async complete() { this.reply(await verifyResearchRequest(this.request)); }
}

describe("background research verification", () => {
  beforeEach(() => {
    OwnedWorker.instances = [];
    vi.stubGlobal("crypto", webcrypto);
    vi.stubGlobal("Worker", OwnedWorker);
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });
  const worker = () => OwnedWorker.instances.at(-1)!;

  it.each([false, true])("defers runtime restoration to the worker and uses the captured time on fallback (%s)", async fallback => {
    const input = memoryTask(); input.status = "running";
    input.agentStatuses = { "Market Analyst": "in_progress" };
    const before = structuredClone(input), restoredAt = "2026-10-08T00:00:00.000Z";
    vi.useFakeTimers(); vi.setSystemTime(new Date(restoredAt));
    const normalize = vi.spyOn(restoration, "normalizeTaskRuntimeState");
    const pending = verifyResearchInBackground([input], undefined, { restoreRuntime: true });
    expect(normalize).not.toHaveBeenCalled();
    expect(worker().request.tasks[0].status).toBe("running");
    expect(worker().request.restoredAt).toBe(restoredAt);
    input.reportVersions[0].reportSections.market_report = "Later caller edit";
    vi.setSystemTime(new Date("2026-10-08T01:00:00.000Z"));
    if (fallback) worker().onmessageerror?.(); else await worker().complete();
    const result = await pending;
    expect(result.execution).toBe(fallback ? "inline" : "worker");
    expect(normalize).toHaveBeenCalledTimes(1);
    expect(result.tasks).toEqual(await verification.verifyResearchTasks([before], restoredAt));
    expect(result.tasks[0].status).toBe("stopped");
    expect(result.tasks[0].updatedAt).toBe(restoredAt);
    expect(result.tasks[0].agentStatuses["Market Analyst"]).toBe("error");
    expect(worker().terminate).toHaveBeenCalledTimes(1);
  });

  it("uses the complete verifier for every domain and cross-task/version conflicts", async () => {
    const first = memoryTask(), conflicting = structuredClone(first);
    conflicting.id = "different-owner";
    conflicting.reportVersions[0].reportSections.market_report = "Conflicting frozen version";
    const tasks = [first, conflicting, numericFixture(), await readinessFixture(), identityFixture()];
    tasks[2].evidenceBundle!.bundle_sha256 = "0".repeat(64);
    const before = structuredClone(tasks);
    const result = verifyResearchInBackground(tasks);
    await worker().complete();
    expect(await result).toEqual({ tasks: await verification.verifyResearchTasks(before), execution: "worker" });
    expect(tasks).toEqual(before);
    expect(worker().terminate).toHaveBeenCalledTimes(1);
    expect(worker().onmessage).toBeNull();
  });

  it("captures research and logs before yielding, including after a worker failure", async () => {
    for (const fail of [false, true]) {
      const task = memoryTask(), original = structuredClone(task);
      const pending = verifyResearchInBackground([task]);
      task.logs[0].message = "Later log";
      task.reportVersions[0].reportSections.market_report = "Later report";
      if (fail) worker().onerror?.({ preventDefault: vi.fn() } as unknown as ErrorEvent);
      else await worker().complete();
      expect(await pending).toEqual({ tasks: await verification.verifyResearchTasks([original]), execution: fail ? "inline" : "worker" });
      expect(worker().terminate).toHaveBeenCalledTimes(1);
    }
  });

  it.each(["unavailable", "constructor", "clone", "post"])("falls back with the original capture semantics when %s fails", async (reason) => {
    const task = memoryTask(), original = structuredClone(task);
    if (reason === "unavailable") vi.stubGlobal("Worker", undefined);
    if (reason === "constructor") vi.stubGlobal("Worker", class { constructor() { throw new Error("Unavailable"); } });
    if (reason === "clone") vi.stubGlobal("structuredClone", () => { throw new Error("Uncloneable"); });
    if (reason === "post") vi.spyOn(OwnedWorker.prototype, "postMessage").mockImplementation(() => { throw new Error("Uncloneable"); });
    const pending = verifyResearchInBackground([task]);
    task.reportSections.final_trade_decision = "Later edit";
    expect(await pending).toEqual({ tasks: await verification.verifyResearchTasks([original]), execution: "inline" });
    if (reason === "post") expect(worker().terminate).toHaveBeenCalledTimes(1);
  });

  it.each([null, { protocol: 1, kind: "failed" }, { protocol: 2, kind: "verified", tasks: [] },
    { protocol: 1, kind: "verified", tasks: [] }, { protocol: 1, kind: "verified", tasks: [{ id: "wrong-task" }] }])("rejects an unusable reply and verifies the captured batch inline", async (reply) => {
    const task = memoryTask();
    const pending = verifyResearchInBackground([task]); worker().reply(reply);
    expect(await pending).toEqual({ tasks: await verification.verifyResearchTasks([task]), execution: "inline" });
  });

  it("bounds a silent worker and ignores late replies after falling back", async () => {
    vi.useFakeTimers();
    const task = memoryTask(), pending = verifyResearchInBackground([task]);
    const late = worker().onmessage!;
    await vi.advanceTimersByTimeAsync(30_000);
    const value = await pending;
    expect(value.execution).toBe("inline");
    expect(value.tasks).toEqual(await verification.verifyResearchTasks([task]));
    late({ data: { protocol: 1, kind: "verified", tasks: [] } } as MessageEvent);
    expect(worker().terminate).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("handles decoding failure once, even if another worker error arrives", async () => {
    const verify = vi.spyOn(verification, "verifyResearchTasks"), task = memoryTask();
    const pending = verifyResearchInBackground([task]);
    const onerror = worker().onerror!;
    worker().onmessageerror?.();
    onerror({ preventDefault: vi.fn() } as unknown as ErrorEvent);
    expect((await pending).execution).toBe("inline");
    expect(verify).toHaveBeenCalledTimes(1);
    expect(worker().terminate).toHaveBeenCalledTimes(1);
  });

  it("aborts an owned worker without starting a fallback or accepting its late reply", async () => {
    const verify = vi.spyOn(verification, "verifyResearchTasks"), controller = new AbortController();
    const pending = verifyResearchInBackground([memoryTask()], controller.signal);
    const rejected = expect(pending).rejects.toMatchObject({ name: "AbortError" });
    const late = worker().onmessage!;
    controller.abort();
    late({ data: { protocol: 1, kind: "failed" } } as MessageEvent);
    await rejected;
    expect(verify).not.toHaveBeenCalled();
    expect(worker().terminate).toHaveBeenCalledTimes(1);
    const alreadyAborted = verifyResearchInBackground([memoryTask()], controller.signal);
    await expect(alreadyAborted).rejects.toMatchObject({ name: "AbortError" });
    expect(OwnedWorker.instances).toHaveLength(1);
  });

  it("keeps cancellation active while the inline fallback is awaiting verification", async () => {
    let release!: (tasks: AnalysisTask[]) => void;
    vi.spyOn(verification, "verifyResearchTasks").mockReturnValue(new Promise(resolve => { release = resolve; }));
    const controller = new AbortController(), pending = verifyResearchInBackground([memoryTask()], controller.signal);
    const rejected = expect(pending).rejects.toMatchObject({ name: "AbortError" });
    worker().onmessageerror?.(); controller.abort(); release([]);
    await rejected;
    expect(worker().terminate).toHaveBeenCalledTimes(1);
  });

  it("keeps inline verification errors observable and skips worker startup for empty history", async () => {
    expect(await verifyResearchInBackground([])).toEqual({ tasks: [], execution: "inline" });
    expect(OwnedWorker.instances).toHaveLength(0);
    vi.stubGlobal("Worker", undefined);
    vi.spyOn(verification, "verifyResearchTasks").mockRejectedValue(new Error("Verification unavailable"));
    await expect(verifyResearchInBackground([memoryTask()])).rejects.toThrow("Verification unavailable");
  });
});
