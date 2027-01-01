import { webcrypto } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyResearchTasks } from "@/features/persistence/verify-research-tasks";
import {
  createFictionalDemoTask,
  FICTIONAL_DEMO_TASK_ID,
  getOrCreateFictionalDemoTask,
} from "./fictional-demo";

describe("fictional demo task", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("is deterministic, complete, and never invokes the network", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const first = getOrCreateFictionalDemoTask([], "zh");
    const repeated = getOrCreateFictionalDemoTask([first], "zh");
    const independentlyCreated = getOrCreateFictionalDemoTask([], "zh");

    expect(first.id).toBe(FICTIONAL_DEMO_TASK_ID);
    expect(repeated).toBe(first);
    expect(independentlyCreated).toEqual(first);
    expect(first).toMatchObject({
      origin: "demo",
      ticker: "EVDM.TEST",
      status: "completed",
    });
    expect(first.reportVersions).toHaveLength(1);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("keeps the full localized conclusion bound to verified saved research", async () => {
    vi.stubGlobal("crypto", webcrypto);
    for (const language of ["zh", "en"] as const) {
      const demo = getOrCreateFictionalDemoTask([], language);
      const expected = createFictionalDemoTask(language).reportSections.final_trade_decision;
      const [verified] = await verifyResearchTasks([demo]);
      expect(verified.evidenceValidation).toBeUndefined();
      expect(verified.memoryValidation).toBeUndefined();
      expect(verified.memoryBundle).toBeDefined();
      expect(verified.reportSections.final_trade_decision).toBe(expected);
      const saved = verified.reportVersions[0];
      expect(saved.memoryValidation).toBeUndefined();
      expect(saved.reportSections.final_trade_decision).toBe(expected);
      const snapshot = saved.memoryBundle!.decision_snapshot;
      expect(snapshot.artifacts[snapshot.decision.decision_text_sha256].payload).toBe(expected);
      expect(expected).toContain(language === "zh" ? "改变判断的条件" : "What would change the view");
      expect(expected).not.toContain("Fictional decision.");
    }
  });

  it("ships matching Chinese and English fictional disclosures", () => {
    const zh = createFictionalDemoTask("zh");
    const en = createFictionalDemoTask("en");

    expect(zh.instrumentName).toContain("完全虚构");
    expect(en.instrumentName).toContain("Entirely Fictional");
    expect(zh.reportSections.market_report).toContain("虚构");
    expect(en.reportSections.market_report).toContain("fictional");
  });

  it.each(["zh", "en"] as const)("keeps both localizations verifiable when %s was opened first", async first => {
    vi.stubGlobal("crypto", webcrypto);
    const second = first === "zh" ? "en" : "zh";
    const initial = getOrCreateFictionalDemoTask([], first);
    const other = getOrCreateFictionalDemoTask([initial], second);
    expect(other.id).not.toBe(initial.id);
    expect(other.reportVersions[0].runId).not.toBe(initial.reportVersions[0].runId);
    const saved = await verifyResearchTasks([initial, other]);
    expect(getOrCreateFictionalDemoTask(saved, first)).toBe(saved[0]);
    expect(getOrCreateFictionalDemoTask(saved, second)).toBe(saved[1]);
    for (const task of saved) {
      expect(task.memoryBundle).toBeDefined();
      expect(task.evidenceBundle).toBeDefined();
      expect(task.reportVersions[0].memoryBundle?.run_id).toBe(task.evidenceBundle?.run_id);
    }
  });
});
