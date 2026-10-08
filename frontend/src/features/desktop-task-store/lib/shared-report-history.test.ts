import { describe, expect, it } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { detached } from "./protocol";
import { shareFrozenReportHistory } from "./shared-report-history";

describe("frozen report history sharing", () => {
  it("retains identical history while preserving a fresh task root and updated runtime fields", () => {
    const prior = detached(createFictionalDemoTask("en"));
    const next = detached({ ...prior, stats: { ...prior.stats, llmCalls: 20 } });
    const result = shareFrozenReportHistory(prior, next);
    expect(result).not.toBe(prior);
    expect(result.stats).toBe(next.stats);
    expect(result.reportVersions).toBe(prior.reportVersions);
    expect(JSON.stringify(result)).toBe(JSON.stringify(next));
    expect(Object.isFrozen(result)).toBe(true);
    expect(() => { result.reportVersions[0].reportSections.market_report = "corrupted"; }).toThrow();
  });

  it.each(["text", "metadata", "review", "unknown-extension", "property-order"])("does not reuse a changed version despite identical ID (%s)", change => {
    const original = createFictionalDemoTask("en");
    const first = original.reportVersions[0];
    const prior = detached({ ...original, reportVersions: [first, { ...first, id: "other" }] });
    const updated = JSON.parse(JSON.stringify(prior));
    const version = updated.reportVersions[0];
    if (change === "text") version.reportSections.market_report += " Changed source text.";
    if (change === "metadata") version.task.analysisDate = "2025-01-02";
    if (change === "review") version.numericValidation = { status: "invalid", reason: "reference_mismatch" };
    if (change === "unknown-extension") version.extension = { nested: "changed" };
    if (change === "property-order") updated.reportVersions[0] = Object.fromEntries(Object.entries(version).reverse());
    const next = detached(updated);
    const result = shareFrozenReportHistory(prior, next);
    expect(result.reportVersions[0]).toBe(next.reportVersions[0]);
    expect(result.reportVersions[1]).toBe(prior.reportVersions[1]);
    expect(JSON.stringify(result)).toBe(JSON.stringify(next));
    expect(Object.isFrozen(result.reportVersions)).toBe(true);
  });

  it("keeps new history additions and never shares across tasks or from mutable input", () => {
    const task = createFictionalDemoTask("en"), prior = detached(task);
    const next = detached({ ...prior, reportVersions: [...prior.reportVersions, { ...prior.reportVersions[0], id: "new" }] });
    const result = shareFrozenReportHistory(prior, next);
    expect(result.reportVersions).toHaveLength(2);
    expect(result.reportVersions[0]).toBe(prior.reportVersions[0]);
    expect(result.reportVersions[1]).toBe(next.reportVersions[1]);
    expect(shareFrozenReportHistory(task, next)).toBe(next);
    const shallow = Object.freeze({ ...task });
    expect(shareFrozenReportHistory(shallow, next)).toBe(next);
    const mutableArray = Object.freeze({ ...prior, reportVersions: [...prior.reportVersions] });
    expect(shareFrozenReportHistory(mutableArray, next)).toBe(next);
    const another = detached({ ...next, id: "another-task" });
    expect(shareFrozenReportHistory(prior, another)).toBe(another);
  });
});
