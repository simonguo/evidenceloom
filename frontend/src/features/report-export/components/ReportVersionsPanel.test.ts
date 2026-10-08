import { webcrypto } from "node:crypto";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFictionalDemoTask } from "../fixtures/fictional-demo";
import { ReportVersionsPanel } from "./ReportVersionsPanel";
import { numericFixture } from "@/features/numeric-review/fixtures/fictional-numeric";
import { proxyTargetMemoryTask, targetMemoryReviewFor } from "@/features/memory/fixtures/target-memory";
import { loadTasks } from "@/features/persistence/local-storage";
import * as evidenceValidation from "@/features/evidence/lib/validation";
import { DesktopTaskMutations } from "@/features/desktop-task-store/lib/mutations";

const { saveTextExport } = vi.hoisted(() => ({ saveTextExport: vi.fn() }));
vi.mock("@/lib/runtime", () => ({ getRuntimeAdapter: () => ({ saveTextExport }) }));

describe("selected immutable report review", () => {
  let container: HTMLDivElement;
  let root: Root;
  async function openSection(id: string) {
    const link = container.querySelector<HTMLAnchorElement>(`a[href="${id}"]`)!;
    await act(async () => { link.closest("details")!.open = true; link.click(); });
    await vi.waitFor(async () => {
      await act(async () => {});
      expect(container.querySelector(id)).not.toBeNull();
    });
  }

  async function clickExport(button: HTMLButtonElement) {
    const count = saveTextExport.mock.calls.length;
    await act(async () => button.click());
    await vi.waitFor(async () => {
      await act(async () => {});
      expect(saveTextExport).toHaveBeenCalledTimes(count + 1);
      expect(container.textContent).toMatch(/Report downloaded|报告已下载/);
    });
  }

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("crypto", webcrypto);
    saveTextExport.mockReset().mockResolvedValue({ status: "saved" });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  it("compares the report being read with its predecessor and follows an explicit reading-date change", async () => {
    const original = createFictionalDemoTask("en"), base = original.reportVersions[0];
    const versions = [1, 2, 3, 4].map(number => ({ ...base, id: `reading-${number}`, versionNumber: number,
      reportSections: { final_trade_decision: `Saved decision ${number}` } }));
    let task = { ...original, reportVersions: versions };
    const render = () => act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
    const select = (element: HTMLSelectElement, id: string) => act(async () => {
      element.value = id; element.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const reading = () => container.querySelector<HTMLSelectElement>("#report-version-select")!;
    const compared = (side: string) => {
      const label = [...container.querySelectorAll<HTMLLabelElement>("#selected-report-comparison label")].find(node => node.textContent === side)!;
      return document.getElementById(label.htmlFor) as HTMLSelectElement;
    };
    await render(); await select(reading(), "reading-2");
    await openSection("#selected-report-comparison");
    await act(async () => { await import("./SavedReportComparisonTools"); });
    expect(compared("Target").value).toBe("reading-2");
    expect(compared("Baseline").value).toBe("reading-1");
    await select(compared("Baseline"), "reading-3");
    await select(compared("Target"), "reading-4");
    task = { ...task, reportVersions: [...versions, { ...versions[3], id: "reading-5", versionNumber: 5 }] };
    await render();
    expect(compared("Baseline").value).toBe("reading-3");
    expect(compared("Target").value).toBe("reading-4");
    const readingDate = reading(); readingDate.focus();
    await select(readingDate, "reading-3");
    expect(compared("Target").value).toBe("reading-3");
    expect(compared("Baseline").value).toBe("reading-2");
    expect(document.activeElement).toBe(readingDate);
    await select(reading(), "reading-1");
    expect(compared("Target").value).toBe("reading-1");
    expect(compared("Baseline").value).toBe("reading-2");
  });

  it.each(["en", "zh"] as const)("opens comparison directly from the saved report and restores reading focus (%s)", async language => {
    const task = createFictionalDemoTask(language), version = task.reportVersions[0];
    const label = language === "zh" ? "对比报告" : "Compare reports";
    const compare = () => [...container.querySelectorAll("button")].find(button => button.textContent === label);
    await act(async () => root.render(createElement(ReportVersionsPanel, { task, language })));
    expect(compare()).toBeUndefined();
    const withHistory = { ...task, reportVersions: [version, { ...version, id: "later-report", versionNumber: version.versionNumber + 1 }] };
    const saved = JSON.stringify(withHistory);
    await act(async () => root.render(createElement(ReportVersionsPanel, { task: withHistory, language })));
    expect(compare()).toBeDefined();
    await act(async () => { compare()!.focus(); compare()!.click(); await import("./SavedReportComparisonTools"); });
    expect(container.querySelector("#selected-report-comparison select")).not.toBeNull();
    expect(document.activeElement?.tagName).toBe("H4");
    expect(document.activeElement?.textContent).toBe(label);
    expect(compare()).toBeUndefined();
    await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === (language === "zh" ? "返回报告" : "Back to report"))!.click());
    expect(document.activeElement).toBe(container.querySelector("#selected-report-body"));
    expect(compare()).toBeDefined();
    expect(JSON.stringify(withHistory)).toBe(saved);
  });

  it("keeps expanded saved research visible across desktop progress projections", async () => {
    const task = createFictionalDemoTask("en");
    task.reportVersions[0].reportSections.market_report = "SAVED-RESEARCH-DURING-PROGRESS";
    const store = new DesktopTaskMutations({ execute: vi.fn(), query: vi.fn() });
    store.initialize({ collection: { collectionId: "reading-test", epoch: "1" },
      heads: [{ taskId: task.id, generation: "1", revision: "1", state: "live" }], legacyTaskImportAllowed: false }, [task]);
    store.seal();
    const parent = store.capture(task), prior = await store.projection(parent);
    await act(async () => root.render(createElement(ReportVersionsPanel, { task: prior, language: "en" })));
    const analysis = [...container.querySelectorAll("details")].find(node => node.querySelector("summary")?.textContent === "Read full analysis")!;
    await act(async () => { analysis.open = true; analysis.dispatchEvent(new Event("toggle")); });
    const group = container.querySelector<HTMLDetailsElement>('details[aria-label="Market Analysis"]')!;
    await act(async () => { group.open = true; group.dispatchEvent(new Event("toggle")); });
    const child = store.prepareUpdate(parent, original => ({ ...original, updatedAt: "2026-10-08T13:00:00Z", status: "running" }));
    const next = await store.projection(child);
    await act(async () => root.render(createElement(ReportVersionsPanel, { task: next, language: "en" })));
    expect(container.querySelector('details[aria-label="Market Analysis"]')).toBe(group);
    expect(group.open).toBe(true);
    expect(group.textContent).toContain("SAVED-RESEARCH-DURING-PROGRESS");
    store.dispose();
  });

  it.each(["en", "zh"] as const)("restores reading disclosures after tools without retaining hidden report DOM (%s)", async language => {
    const original = createFictionalDemoTask(language);
    const version = { ...original.reportVersions[0], reportSections: {
      final_trade_decision: `**Executive Summary**: Wait for confirmation.\n\n**Investment Thesis**: ${"Detailed reasoning. ".repeat(100)} END-OF-REASONING`,
      market_report: "SAVED-MARKET-REPORT",
    } };
    const older = { ...version, id: "older-reading-version", versionNumber: 0 };
    const task = { ...original, reportVersions: [older, version] };
    const frozen = JSON.stringify(task);
    const fullLabel = language === "zh" ? "查看完整分析" : "Read full analysis";
    const groupLabel = language === "zh" ? "市场分析" : "Market Analysis";
    const disclosure = (label: string) => [...container.querySelectorAll("details")].find(node => node.querySelector(":scope > summary")?.textContent === label)!;
    const expand = async (label: string) => act(async () => {
      const node = disclosure(label); node.open = true; node.dispatchEvent(new Event("toggle"));
    });
    const render = (value = task) => act(async () => root.render(createElement(ReportVersionsPanel, { task: value, language })));
    await render();
    await expand(fullLabel); await expand(groupLabel);
    const fullReasoning = [...container.querySelectorAll("button")].find(button => button.textContent === (language === "zh" ? "展开完整论证与风险" : "Read full reasoning and risks"))!;
    await act(async () => fullReasoning.click());
    expect(container.textContent).toContain("END-OF-REASONING");
    await openSection("#selected-report-comparison");
    expect(container.querySelector("#selected-report-body")).toBeNull();
    // Comparison legitimately renders saved text once its lazy module is ready.
    // The reading preview itself must be unmounted, regardless of load timing.
    expect(container.querySelector(`details[aria-label="${groupLabel}"]`)).toBeNull();
    expect([...container.querySelectorAll("button")].some(button => button.textContent === fullReasoning.textContent)).toBe(false);
    await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === (language === "zh" ? "返回报告" : "Back to report"))!.click());
    expect(disclosure(fullLabel).open).toBe(true);
    expect(disclosure(groupLabel).open).toBe(true);
    expect(container.textContent).toContain("END-OF-REASONING");
    expect(container.textContent).toContain("SAVED-MARKET-REPORT");
    expect(document.activeElement).toBe(container.querySelector("#selected-report-body"));
    const select = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    for (const id of [older.id, version.id]) {
      await act(async () => { select.value = id; select.dispatchEvent(new Event("change", { bubbles: true })); });
      expect(disclosure(fullLabel).open).toBe(false);
      expect(container.textContent).not.toContain("END-OF-REASONING");
    }
    await expand(fullLabel); await expand(groupLabel);
    await render({ ...task, id: "another-task" });
    expect(disclosure(fullLabel).open).toBe(false);
    expect(container.textContent).not.toContain("SAVED-MARKET-REPORT");
    expect(JSON.stringify(task)).toBe(frozen);
    expect(saveTextExport).not.toHaveBeenCalled();
  });

  it("does not promote a stale decision without final prose and keeps export controls keyboard dismissible", async () => {
    const original = createFictionalDemoTask("en");
    const version = { ...original.reportVersions[0], decision: "Buy", reportSections: { market_report: "Available research only." } };
    await act(async () => root.render(createElement(ReportVersionsPanel, { task: { ...original, reportVersions: [version] }, language: "en" })));
    const header = container.querySelector("header")!;
    expect(header.querySelector("h3")?.textContent).toBe("No final conclusion saved");
    expect(container.querySelector("#selected-report-body > summary")?.textContent).toBe("Available research");
    const exports = header.querySelector("details")!;
    expect(exports.open).toBe(false);
    await act(async () => { exports.open = true; exports.querySelector("button")!.focus(); exports.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(exports.open).toBe(false);
    expect(document.activeElement).toBe(exports.querySelector("summary"));
    expect(saveTextExport).not.toHaveBeenCalled();
  });

  it("replaces the combined saved numeric panel on legacy selection and restores only the selected receipt", async () => {
    const task = numericFixture(), saved = task.reportVersions[0], legacy = task.reportVersions[1];
    await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "zh" })));
    expect(container.textContent).not.toContain(saved.numericReviews![0].review_id);
    await openSection("#selected-report-review");
    const numericHeadings = () => [...container.querySelectorAll("h4")].filter((heading) => heading.textContent === "保存数值字段审阅");
    await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toContain(saved.numericReviews![0].review_id); });
    expect(numericHeadings()).toHaveLength(1);
    expect(container.textContent).toContain("所选数值相符");
    const select = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    await act(async () => { select.value = legacy.id; select.dispatchEvent(new Event("change", { bubbles: true })); });
    await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toContain("此历史版本没有冻结原文快照，不能创建数值审阅。"); });
    expect(numericHeadings()).toHaveLength(1);
    expect(container.textContent).not.toContain("所选数值相符");
    expect(container.textContent).not.toContain(saved.numericReviews![0].review_id);
    expect(container.querySelector('[aria-label="所选已存报告 v1"]')).not.toBeNull();
    await act(async () => { select.value = saved.id; select.dispatchEvent(new Event("change", { bubbles: true })); });
    await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toContain(saved.numericReviews![0].review_id); });
    expect(numericHeadings()).toHaveLength(1);
    expect(container.textContent).toContain("所选数值相符");
    expect(container.textContent).not.toContain("此历史版本没有冻结原文快照，不能创建数值审阅。");
    expect(container.querySelector('[aria-label="所选已存报告 v2"]')).not.toBeNull();
  });

  it("does not run hidden attachment and numeric verification when reading a saved report", async () => {
    const task = numericFixture();
    const verify = vi.spyOn(evidenceValidation, "verifyEvidenceBundle");
    try {
      await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
      expect(verify).not.toHaveBeenCalled();
      expect(container.querySelector('details[data-evidence-record-id]')).toBeNull();
      // Reading numbers must not start evidence or hidden attachment checks.
      await openSection("#selected-report-review");
      await vi.waitFor(async () => { await act(async () => {}); expect(verify.mock.calls.length).toBeGreaterThan(1); });
      expect(container.textContent).toContain("Numeric");
    } finally { verify.mockRestore(); }
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("selects the same frozen report and quality for preview and export", async () => {
    const task = createFictionalDemoTask("en");
    const first = {
      ...task.reportVersions[0],
      decision: "Buy",
      reportSections: { final_trade_decision: "Rating: Buy\n\nFirst frozen report." },
      outputQuality: {
        portfolio_manager: { status: "unvalidated_text", schema: "PortfolioDecision", source: "raw_response", reason: "no_tool_call" },
      } as const,
    };
    const second = {
      ...first, id: "version-2", runId: "run-2", versionNumber: 2,
      decision: "Sell",
      reportSections: { final_trade_decision: "Rating: Sell\n\nSecond frozen report." },
      outputQuality: {
        portfolio_manager: { status: "validated_schema", schema: "PortfolioDecision", source: "structured" },
      } as const,
    };
    const currentTask = { ...task, decision: second.decision, reportSections: second.reportSections, outputQuality: second.outputQuality, reportVersions: [first, second] };
    await act(async () => root.render(createElement(ReportVersionsPanel, { task: currentTask, language: "en" })));
    expect(container.textContent).toContain("Second frozen report.");
    expect(container.querySelector('[aria-label="Selected saved report v2"] h3')?.textContent).toBe("Sell");
    await openSection("#selected-report-evidence");
    expect(container.textContent).toContain("Format validated");

    const select = container.querySelector("select")!;
    await act(async () => {
      select.value = first.id;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(container.querySelector('[aria-label="Selected saved report v1"] h3')?.textContent).toBe("Buy");
    expect(container.querySelector("#selected-report-body")).toBeNull();
    expect(container.textContent).toContain("Text fallback · format unvalidated");

    const exportButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Markdown")!;
    await clickExport(exportButton);
    const request = saveTextExport.mock.calls[0][0];
    expect(request.content).toContain("First frozen report.");
    expect(request.content).not.toContain("Second frozen report.");
    expect(request.content).toContain("Text fallback · format unvalidated");
    expect(container.querySelector('[role="status"]')?.textContent).toContain("Report downloaded");
  });

  it("opens saved summaries first, resets expanded reasoning on version switches, and exports the complete original", async () => {
    const task = createFictionalDemoTask("en");
    task.reportVersions = [1, 2].map(number => ({ ...task.reportVersions[0], id: `long-version-${number}`, versionNumber: number,
      reportSections: { final_trade_decision: `**Rating**: Hold\n\n**Executive Summary**: Frozen summary ${number}.\n\n**Investment Thesis**: ${"Fictional detail. ".repeat(200)} END-${number}` } }));
    const original = JSON.stringify(task);
    await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
    const report = () => container.querySelector("#selected-report-body")!;
    expect(report().textContent).toContain("Frozen summary 2"); expect(report().textContent).not.toContain("END-2");
    await act(async () => report().querySelector("button")!.click());
    expect(report().textContent).toContain("END-2");
    const select = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    await act(async () => { select.value = task.reportVersions[0].id; select.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(report().textContent).toContain("Frozen summary 1"); expect(report().textContent).not.toContain("END-1");
    expect(report().textContent).not.toContain("Frozen summary 2");
    const markdown = [...container.querySelectorAll("button")].find(button => button.textContent === "Markdown")!;
    await clickExport(markdown);
    expect(saveTextExport.mock.calls[0][0].content).toContain(task.reportVersions[0].reportSections.final_trade_decision);
    expect(saveTextExport.mock.calls[0][0].content).not.toContain("END-2");
    expect(JSON.stringify(task)).toBe(original);
  });

  it.each(["zh", "en"] as const)("keeps the %s saved scope tied to the selected version in reading and export", async (language) => {
    const task = createFictionalDemoTask(language), saved = task.reportVersions[0];
    const first = { ...saved, run: { ...saved.run!, runtimeRunSettings: { analysts: ["market"] } } };
    const second = { ...saved, id: "scope-v2", runId: "scope-run-v2", versionNumber: 2,
      run: { ...saved.run!, runtimeRunSettings: { analysts: ["news", "social"] } } };
    const current = { ...task, reportVersions: [first, second] };
    const before = JSON.stringify(current);
    const technical = language === "zh" ? "仅技术面" : "Technicals only";
    const news = language === "zh" ? "新闻 · 市场情绪" : "News · Sentiment";
    await act(async () => root.render(createElement(ReportVersionsPanel, { task: current, language })));
    expect(container.querySelector("header")?.textContent).toContain(news);
    expect(container.querySelector("header")?.textContent).not.toContain(technical);
    const select = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    await act(async () => { select.value = first.id; select.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(container.querySelector("header")?.textContent).toContain(technical);
    expect(container.querySelector("header")?.textContent).not.toContain(news);
    await clickExport([...container.querySelectorAll("button")].find(button => button.textContent === "Markdown")!);
    expect(saveTextExport.mock.calls[0][0].content).toContain(technical);
    expect(saveTextExport.mock.calls[0][0].content).not.toContain(news);
    expect(JSON.stringify(current)).toBe(before);
  });

  it("isolates selected v2 proxy memory and later facts from a legacy version and its export", async () => {
    const task = await proxyTargetMemoryTask();
    const current = { ...task.reportVersions[0], versionNumber: 2, evaluationReviews: [await targetMemoryReviewFor(task)] };
    const legacy = { ...current, id: "absent-memory-version", runId: "44444444-4444-4444-8444-444444444444", versionNumber: 1,
      createdAt: "2025-02-13T12:05:00.000000Z", memoryBundle: undefined, evidenceBundle: undefined, evaluationReviews: [], legacy: true };
    task.reportVersions = [legacy, current];
    await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
    expect(container.querySelector('[aria-label="Immutable research memory"]')).toBeNull();
    await openSection("#selected-report-evidence");
    await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toContain("US500 → ^GSPC"); });
    expect(container.textContent).toContain("Later evaluation review");
    const select = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    await act(async () => { select.value = legacy.id; select.dispatchEvent(new Event("change", { bubbles: true })); });
    await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toContain("No immutable memory attachment was saved for this version"); });
    expect(container.querySelectorAll('[aria-label="Immutable research memory"]')).toHaveLength(1);
    expect(container.textContent).not.toContain("US500 → ^GSPC");
    expect(container.textContent).not.toContain("Later evaluation review");
    const json = [...container.querySelectorAll("button")].find((button) => button.textContent === "Report JSON")!;
    await clickExport(json);
    const exported = JSON.parse(saveTextExport.mock.calls[0][0].content);
    expect(exported.memory_bundle).toBeNull();
    expect(exported.evaluation_reviews).toEqual([]);
    expect(exported).not.toHaveProperty("memory_verification_scope");
    await act(async () => { select.value = current.id; select.dispatchEvent(new Event("change", { bubbles: true })); });
    await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toContain("US500 → ^GSPC"); });
    expect(container.textContent).toContain("Later evaluation review");
    expect(container.querySelectorAll('[aria-label="Immutable research memory"]')).toHaveLength(1);
  });

  it("exports the reading version independently of comparison choices and never reads arriving live task prose", async () => {
    const original = createFictionalDemoTask("en");
    const versions = [1, 2, 3].map((number) => ({ ...original.reportVersions[0], id: `saved-v${number}`, runId: `saved-run-${number}`,
      versionNumber: number, reportSections: { market_report: `FROZEN-${number}` } }));
    const task = { ...original, reportVersions: versions, reportSections: { market_report: "LIVE-NOT-SAVED" } };
    await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
    await openSection("#selected-report-comparison");
    const comparison = [...container.querySelectorAll("details")].find((details) => details.querySelector(":scope > summary")?.textContent === "Compare saved report versions")!;
    await act(async () => { comparison.open = true; comparison.dispatchEvent(new Event("toggle")); });
    const baselineLabel = [...container.querySelectorAll("label")].find((label) => label.textContent === "Baseline")!;
    const baseline = document.getElementById(baselineLabel.htmlFor) as HTMLSelectElement;
    const targetLabel = [...container.querySelectorAll("label")].find((label) => label.textContent === "Target")!;
    const target = document.getElementById(targetLabel.htmlFor) as HTMLSelectElement;
    await act(async () => { baseline.value = versions[0].id; baseline.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => { target.value = versions[0].id; target.dispatchEvent(new Event("change", { bubbles: true })); });
    const selected = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    expect(selected.value).toBe(versions[2].id);
    const markdown = [...container.querySelectorAll("button")].find((button) => button.textContent === "Markdown")!;
    await clickExport(markdown);
    expect(saveTextExport.mock.calls[0][0].content).toContain("FROZEN-3");
    expect(saveTextExport.mock.calls[0][0].content).not.toContain("FROZEN-1");
    await act(async () => { selected.value = versions[1].id; selected.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(baseline.value).toBe(versions[0].id); expect(target.value).toBe(versions[1].id);
    await act(async () => root.render(createElement(ReportVersionsPanel, { task: { ...task, reportSections: { market_report: "ARRIVING-LIVE" } }, language: "en" })));
    expect(container.textContent).not.toContain("LIVE-NOT-SAVED"); expect(container.textContent).not.toContain("ARRIVING-LIVE");
    expect(comparison.textContent).toContain("FROZEN-1"); expect(comparison.textContent).toContain("FROZEN-2");
    expect(comparison.textContent).not.toContain("FROZEN-3");
    await clickExport(markdown);
    expect(saveTextExport.mock.calls[1][0].content).toContain("FROZEN-2");
    expect(saveTextExport.mock.calls[1][0].content).not.toContain("FROZEN-1");
    expect(saveTextExport.mock.calls[1][0].content).not.toContain("FROZEN-3");
  });

  it("keeps a healthy selected version exportable when comparison opens a stored old version with null task metadata", async () => {
    const task = createFictionalDemoTask("en");
    const older = { ...task.reportVersions[0], id: "stored-malformed-old", runId: "old-run", versionNumber: 1,
      task: null, reportSections: { market_report: "OLD-EXACT\r\n", final_trade_decision: "Rating: Hold" } };
    const latest = { ...task.reportVersions[0], id: "stored-healthy-latest", runId: "latest-run", versionNumber: 2,
      reportSections: { market_report: "LATEST-EXACT\r\n", final_trade_decision: "Rating: Hold" } };
    localStorage.setItem("evidenceloom.analysisTasks.v1", JSON.stringify([{ ...task, reportVersions: [older, latest] }]));
    const retained = loadTasks()[0];
    const frozen = JSON.stringify(retained);
    expect(retained.reportVersions[0].task).toBeNull();
    await act(async () => root.render(createElement(ReportVersionsPanel, { task: retained, language: "en" })));
    await openSection("#selected-report-comparison");
    const disclosure = [...container.querySelectorAll<HTMLDetailsElement>("details")].find(d => d.querySelector(":scope > summary")?.textContent === "Compare saved report versions")!;
    await act(async () => { disclosure.open = true; disclosure.dispatchEvent(new Event("toggle")); });
    const baseline = container.querySelector('[aria-label="Baseline v1"]')!;
    expect(baseline.textContent).toContain("Some saved version metadata is unavailable");
    const versionDetails = baseline.querySelector<HTMLDetailsElement>("details")!;
    await act(async () => { versionDetails.open = true; versionDetails.dispatchEvent(new Event("toggle")); });
    const market = disclosure.querySelector('summary[id$="market_report"]')!.parentElement as HTMLDetailsElement;
    await act(async () => { market.open = true; market.dispatchEvent(new Event("toggle")); });
    const instrument = [...baseline.querySelectorAll("dt")].find(dt => dt.textContent === "Instrument")!;
    expect(instrument.nextElementSibling?.textContent).toBe("Not recorded · unknown");
    expect(container.querySelector('[aria-label="Baseline v1 · Market Analysis"] pre')?.textContent).toBe("OLD-EXACT\r\n");
    const selected = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    expect(selected.value).toBe(latest.id);
    const targetLabel = [...container.querySelectorAll<HTMLLabelElement>("label")].find(l => l.textContent === "Target")!;
    const target = document.getElementById(targetLabel.htmlFor) as HTMLSelectElement;
    await act(async () => { target.value = older.id; target.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => { target.value = latest.id; target.dispatchEvent(new Event("change", { bubbles: true })); });
    const json = [...container.querySelectorAll<HTMLButtonElement>("button")].find(b => b.textContent === "Report JSON")!;
    await clickExport(json);
    expect(JSON.parse(saveTextExport.mock.calls[0][0].content).report.id).toBe(latest.id);
    expect(JSON.stringify(retained)).toBe(frozen);
  });

  it("shows only public manifest fields from actual persisted versions without exposing saved extensions", async () => {
    const task = createFictionalDemoTask("en");
    const version = { ...task.reportVersions[0], run: { ...task.reportVersions[0].run!,
      privateExtension: { body: "OWNED-PRIVATE-MANIFEST-SENTINEL" },
      runtimeRunSettings: { temperature: "0.1250", privateExtension: "OWNED-PRIVATE-NESTED-SENTINEL" } } };
    localStorage.setItem("evidenceloom.analysisTasks.v1", JSON.stringify([{ ...task, reportVersions: [version, { ...version, id: "stored-second", runId: "run-second", versionNumber: 2 }] }]));
    const retained = loadTasks()[0];
    const frozen = JSON.stringify(retained);
    await act(async () => root.render(createElement(ReportVersionsPanel, { task: retained, language: "en" })));
    await openSection("#selected-report-comparison");
    const disclosure = [...container.querySelectorAll<HTMLDetailsElement>("details")].find(d => d.querySelector(":scope > summary")?.textContent === "Compare saved report versions")!;
    await act(async () => { disclosure.open = true; disclosure.dispatchEvent(new Event("toggle")); });
    const versionDetails = [...disclosure.querySelectorAll<HTMLDetailsElement>("details")].filter(item => item.querySelector("summary")?.textContent === "Version details");
    expect(versionDetails).toHaveLength(2);
    for (const item of versionDetails) await act(async () => { item.open = true; item.dispatchEvent(new Event("toggle")); });
    const manifests = [...disclosure.querySelectorAll<HTMLDetailsElement>("details")].filter((item) => item.querySelector("summary")?.textContent === "Saved run manifest");
    expect(manifests).toHaveLength(2);
    for (const manifest of manifests) await act(async () => { manifest.open = true; manifest.dispatchEvent(new Event("toggle")); });
    expect(disclosure.textContent).toContain('"temperature": "0.1250"');
    expect(disclosure.textContent).not.toContain("OWNED-PRIVATE");
    expect(JSON.stringify(retained)).toBe(frozen);
  });

  it("binds the prominent frozen dates, report text and checks to the selected version rather than the live task", async () => {
    const original = createFictionalDemoTask("en");
    const first = { ...original.reportVersions[0], id: "guide-first", runId: "guide-run-first", versionNumber: 1,
      createdAt: "2024-01-02T10:00:00.000Z", task: { ...original.reportVersions[0].task, analysisDate: "2024-01-01" },
      reportSections: { market_report: "FIRST-SAVED-REPORT" },
      outputQuality: { portfolio_manager: { status: "unvalidated_text", schema: "PortfolioDecision", source: "raw_response", reason: "no_tool_call" } } as const };
    const second = { ...first, id: "guide-second", runId: "guide-run-second", versionNumber: 2,
      createdAt: "2025-02-04T11:00:00.000Z", task: { ...first.task, analysisDate: "2025-02-03" },
      reportSections: { market_report: "SECOND-SAVED-REPORT" },
      outputQuality: { portfolio_manager: { status: "validated_schema", schema: "PortfolioDecision", source: "structured" } } as const };
    const task = { ...original, analysisDate: "2026-10-07", reportSections: { market_report: "CURRENT-UNSAVED-REPORT" }, reportVersions: [first, second] };
    await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
    const selected = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    const context = () => container.querySelector('[aria-label="Selected saved report v' + (selected.value === first.id ? "1" : "2") + '"]')!;
    expect(context().querySelector('time[datetime="2025-02-04T11:00:00.000Z"]')).not.toBeNull();
    expect(context().querySelector('time[datetime="2025-02-03"]')).not.toBeNull();
    await openSection("#selected-report-evidence");
    const checks = container.querySelector("#selected-report-evidence")!;
    expect(checks.textContent).toContain("Format validated");
    await act(async () => { selected.value = first.id; selected.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(context().querySelector('time[datetime="2024-01-02T10:00:00.000Z"]')).not.toBeNull();
    expect(context().querySelector('time[datetime="2024-01-01"]')).not.toBeNull();
    expect(context().textContent).not.toContain("2026-10-07");
    expect(container.querySelector("#selected-report-body")).toBeNull();
    expect(checks.textContent).toContain("Text fallback · format unvalidated");
    await act(async () => root.render(createElement(ReportVersionsPanel, { task: { ...task, reportSections: { market_report: "ARRIVING-UNSAVED-REPORT" } }, language: "en" })));
    expect(selected.value).toBe(first.id);
    expect(container.textContent).not.toContain("CURRENT-UNSAVED-REPORT");
    expect(container.textContent).not.toContain("ARRIVING-UNSAVED-REPORT");
    await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === "Back to report")!.click());
    expect(container.querySelector("#selected-report-body")?.textContent).toContain("FIRST-SAVED-REPORT");
    expect(container.querySelector("#selected-report-body")?.textContent).not.toContain("SECOND-SAVED-REPORT");
  });

  it("keeps tools out of the reading view and returns keyboard focus to the report in both languages", async () => {
    const task = createFictionalDemoTask("en");
    for (const language of ["en", "zh"] as const) {
      await act(async () => root.render(createElement(ReportVersionsPanel, { task, language })));
      expect(container.querySelector("#selected-report-body")).not.toBeNull();
      expect(container.querySelector("#selected-report-evidence")).toBeNull();
      expect(container.querySelector("#selected-report-review")).toBeNull();
      expect(container.querySelector("#selected-report-comparison")).toBeNull();
      const menu = container.querySelector('summary[aria-label="' + (language === "zh" ? "更多报告操作" : "More report actions") + '"]')!.parentElement as HTMLDetailsElement;
      await act(async () => { menu.open = true; menu.querySelector("a")!.focus(); menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
      expect(menu.open).toBe(false); expect(document.activeElement).toBe(menu.querySelector("summary"));
      for (const href of ["#selected-report-evidence", "#selected-report-review", "#selected-report-comparison"]) {
        await openSection(href);
        expect(menu.open).toBe(false);
        expect(container.querySelector(href)).not.toBeNull();
        expect(document.activeElement?.tagName).toBe("H4");
        expect(container.querySelector("#selected-report-body")).toBeNull();
        const back = [...container.querySelectorAll("button")].find(button => button.textContent === (language === "zh" ? "返回报告" : "Back to report"))!;
        await act(async () => back.click());
        expect(container.querySelector(href)).toBeNull();
        expect(document.activeElement).toBe(container.querySelector("#selected-report-body"));
      }
    }
  });

  it("does not synthesize saved versions from completed prose and keeps persisted legacy and fictional boundaries explicit", async () => {
    const original = createFictionalDemoTask("en");
    const unsaved = { ...original, origin: "analysis" as const, status: "completed" as const,
      reportVersions: [], reportSections: { market_report: "COMPLETED-BUT-NOT-A-SAVED-VERSION" } };
    for (const language of ["en", "zh"] as const) {
      await act(async () => root.render(createElement(ReportVersionsPanel, { task: unsaved, language })));
      expect(container.querySelector("#report-version-select")).toBeNull();
      expect(container.querySelector("#selected-report-body")).toBeNull();
      expect(container.textContent).not.toContain("COMPLETED-BUT-NOT-A-SAVED-VERSION");
      expect(container.textContent).toContain(language === "zh" ? "暂无已保存报告版本" : "No saved report versions yet.");
      expect(container.textContent).toContain(language === "zh" ? "选择报告日期，查看当时的结论与研究" : "Choose a report date to review its conclusion and research");
      const legacy = { ...original.reportVersions[0], legacy: true, run: null, id: "persisted-legacy-guide", runId: "persisted-legacy-run" };
      const saved = { ...unsaved, reportVersions: [legacy] };
      await act(async () => root.render(createElement(ReportVersionsPanel, { task: saved, language })));
      expect(container.querySelector<HTMLSelectElement>("#report-version-select")?.value).toBe(legacy.id);
      expect(container.textContent).not.toContain(language === "zh" ? "暂无已保存报告版本" : "No saved report versions yet.");
      await openSection("#selected-report-evidence");
      expect(container.textContent).toContain(language === "zh" ? "历史版本未记录" : "Not recorded for this historical version");
      await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === (language === "zh" ? "返回报告" : "Back to report"))!.click());
      const preview = container.querySelector("#selected-report-body")!;
      expect(preview.textContent).toContain(language === "zh" ? "仅供研究参考，不构成金融、投资、法律或交易建议" : "for research only. It is not financial, investment, legal, or trading advice");
      expect(preview.textContent).not.toContain(language === "zh" ? "完全虚构的演示报告：" : "Entirely fictional demo report:");
      await act(async () => root.render(createElement(ReportVersionsPanel, { task: original, language })));
      expect(container.querySelector("#selected-report-body")?.textContent).toContain(language === "zh" ? "完全虚构的演示报告：" : "Entirely fictional demo report:");
    }
    expect(unsaved.reportVersions).toEqual([]);
    expect(saveTextExport).not.toHaveBeenCalled();
  });
});
