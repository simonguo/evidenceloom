import { describe, expect, it } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { detached } from "./protocol";
import { captureTaskWithHistory, shareFrozenReportHistory } from "./shared-report-history";

describe("capturing a task around immutable history", () => {
  it.each([false, true])("retains exact history while capturing new current-run fields (separate snapshot=%s)", separate => {
    const previous = detached(createFictionalDemoTask("en"));
    const history = separate ? detached(previous.reportVersions) : previous.reportVersions;
    const next = { ...previous, reportVersions: history, stats: { ...previous.stats, llmCalls: 99 },
      logs: [{ id: "new", message: "captured", type: "System", timestamp: "now" }] };
    const result = captureTaskWithHistory(previous, next);
    expect(JSON.stringify(result)).toBe(JSON.stringify(next));
    expect(result).not.toBe(previous); expect(result).not.toBe(next);
    expect(result.reportVersions).toBe(previous.reportVersions);
    next.stats.llmCalls = 200; next.logs[0].message = "changed after capture";
    expect(result.stats.llmCalls).toBe(99); expect(result.logs[0].message).toBe("captured");
    expect(() => { result.reportVersions[0].reportSections.market_report = "changed"; }).toThrow();
    expect(() => { result.logs[0].message = "changed"; }).toThrow();
    expect(captureTaskWithHistory(result, result)).not.toBe(result);
  });

  it.each(["text", "review", "metadata", "unknown", "order", "new-version", "another-task"])("captures a changed history despite its claimed IDs (%s)", change => {
    const previous = detached(createFictionalDemoTask("en"));
    const input = JSON.parse(JSON.stringify(previous));
    const version = input.reportVersions[0];
    if (change === "text") version.reportSections.market_report += " changed";
    if (change === "review") version.numericValidation = { status: "invalid", reason: "reference_mismatch" };
    if (change === "metadata") version.task.analysisDate = "2026-01-01";
    if (change === "unknown") version.extension = { value: "retain" };
    if (change === "order") input.reportVersions[0] = Object.fromEntries(Object.entries(version).reverse());
    if (change === "new-version") input.reportVersions.push({ ...version, id: "new" });
    if (change === "another-task") input.id = "another-task";
    const next = detached(input), result = captureTaskWithHistory(previous, next);
    expect(JSON.stringify(result)).toBe(JSON.stringify(next));
    expect(result.reportVersions).not.toBe(previous.reportVersions);
  });

  it("does not borrow mutable descendants from shallowly frozen history", () => {
    const input = createFictionalDemoTask("en");
    const previous = Object.freeze({ ...input, reportVersions: Object.freeze([...input.reportVersions]) }) as typeof input;
    const next = { ...previous, updatedAt: "later" }, expected = JSON.stringify(next);
    const result = captureTaskWithHistory(previous, next);
    input.reportVersions[0].reportSections.market_report = "changed after capture";
    expect(JSON.stringify(result)).toBe(expected);
    expect(result.reportVersions).not.toBe(previous.reportVersions);
  });

  it("preserves serializer transformations instead of treating object keys as JSON bytes", () => {
    const previous = detached(createFictionalDemoTask("en"));
    const original = previous.reportVersions[0];
    const transformed = Object.freeze({ ...original, toJSON: () => ({ ...original, decision: "REVIEW" }) });
    const reportVersions = [transformed];
    Object.freeze(reportVersions);
    const next = { ...previous, reportVersions };
    expect(JSON.stringify(captureTaskWithHistory(previous, next))).toBe(JSON.stringify(next));
    const root = { ...previous, toJSON: () => ({ ...previous, id: "different-root" }) };
    expect(JSON.stringify(captureTaskWithHistory(previous, root))).toBe(JSON.stringify(root));
  });

  it("does not reevaluate task accessors while deciding whether history can be shared", () => {
    const previous = detached(createFictionalDemoTask("en"));
    let idReads = 0, historyReads = 0;
    const next = { ...previous, get id() { idReads++; return previous.id; },
      get reportVersions() { historyReads++; return previous.reportVersions; } };
    const result = captureTaskWithHistory(previous, next);
    expect(idReads).toBe(1); expect(historyReads).toBe(1);
    expect(JSON.stringify(result)).toBe(JSON.stringify(previous));
    Object.freeze(next); idReads = 0; historyReads = 0;
    expect(JSON.stringify(captureTaskWithHistory(next, next))).toBe(JSON.stringify(previous));
    expect(idReads).toBe(1); expect(historyReads).toBe(1);
  });
});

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
