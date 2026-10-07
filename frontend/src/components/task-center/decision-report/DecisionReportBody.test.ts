import { webcrypto } from "node:crypto";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fixture from "../../../../../tests/fixtures/evidence_bundle_v1.json";
import { createEmptyTask, defaultTaskDraft } from "@/lib/analysis";
import type { AnalysisTask } from "@/lib/types";
import * as validation from "@/features/evidence/lib/validation";
import { DecisionReportBody } from "./DecisionReportBody";

const recordId = fixture.records[0].id;
async function makeTask(text = `判断依据 [E:${recordId}]，再次引用 [E:${recordId}]。`): Promise<AnalysisTask> {
  const bundle = validation.copyEvidenceBundle(fixture);
  const ids = validation.citationReferences(text);
  const missing = ids.filter(id => !bundle.records.some(record => record.id === id));
  bundle.citation_audit.final_trade_decision = { referenced_ids: ids, unresolved_ids: missing, status: missing.length ? "unresolved" : ids.length ? "resolved" : "none" };
  const { bundle_sha256: _, ...body } = bundle;
  bundle.bundle_sha256 = await validation.sha256(body);
  return { ...createEmptyTask({ ...defaultTaskDraft(), ticker: bundle.instrument, analysisDate: bundle.analysis_date }, "owned-decision-source"),
    status: "completed", reportSections: { final_trade_decision: text }, evidenceBundle: bundle };
}

describe("decision source reading", () => {
  let container: HTMLDivElement, root: Root;
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); vi.stubGlobal("crypto", webcrypto);
    container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
  });
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  const render = (task: AnalysisTask) => act(async () => root.render(createElement(DecisionReportBody, { task, language: "zh" })));
  const links = () => [...container.querySelectorAll<HTMLAnchorElement>('a[aria-label^="查看依据"]')];
  const source = () => container.querySelector<HTMLElement>('[aria-label="引用来源"]');
  const waitFor = (text: string) => vi.waitFor(async () => { await act(async () => {}); expect(source()?.textContent).toContain(text); });

  it("keeps summary citations usable and closes their source when switching to full reasoning", async () => {
    const task = await makeTask(`**Executive Summary**: 原报告摘要 [E:${recordId}]。\n\n**Investment Thesis**: ${"详细的虚构论证。".repeat(200)}完整论证末尾。`);
    const original = JSON.stringify(task);
    await render(task);
    expect(container.textContent).not.toContain("完整论证末尾");
    await act(async () => links()[0].click()); await waitFor("Fictional fixture");
    const toggle = [...container.querySelectorAll("button")].find(button => button.textContent?.includes("展开完整论证"))!;
    toggle.focus(); await act(async () => toggle.click());
    expect(source()).toBeNull(); expect(document.activeElement).toBe(toggle);
    expect(container.textContent).toContain("完整论证末尾");
    await act(async () => links()[0].click()); await waitFor("Fictional fixture");
    expect(JSON.stringify(task)).toBe(original);
  });

  it("opens only the requested source, defers verification until requested, and restores reading focus on close", async () => {
    const task = await makeTask(), original = JSON.stringify(task);
    const verify = vi.spyOn(validation, "verifyEvidenceBundle");
    await render(task);
    expect(links().map(link => link.textContent)).toEqual(["[1]", "[1]"]);
    expect(source()).toBeNull(); expect(verify).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain(recordId);
    links()[1].focus(); await act(async () => links()[1].click());
    expect(document.activeElement).toBe(source());
    await waitFor("Fictional fixture");
    expect(verify).toHaveBeenCalledTimes(1);
    expect(source()?.querySelector("a")?.href).toBe("https://example.com/research");
    expect(source()?.textContent).toContain("尚不能确认此资料在分析日期当时已可获取");
    expect(source()?.textContent).not.toContain("SHA-256");
    expect(source()?.textContent).not.toContain(recordId);
    await act(async () => source()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(source()).toBeNull(); expect(document.activeElement).toBe(links()[1]);
    await act(async () => links()[0].click()); await waitFor("Fictional fixture");
    expect(verify).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(task)).toBe(original);
  });

  it("does not parse or insert the full large payload until requested", async () => {
    const task = await makeTask(), bundle = task.evidenceBundle!;
    const oldHash = bundle.records[0].output_sha256;
    const artifact = { kind: "tool_text" as const, payload: `[E:${recordId}]\n${"Long fictional source. ".repeat(10000)}END-OF-SOURCE` };
    const hash = await validation.sha256(artifact);
    delete bundle.artifacts[oldHash]; bundle.artifacts[hash] = artifact; bundle.records[0].output_sha256 = hash;
    const { bundle_sha256: _, ...body } = bundle; bundle.bundle_sha256 = await validation.sha256(body);
    await render(task); expect(container.querySelector("pre")).toBeNull();
    await act(async () => links()[0].click()); await waitFor("Long fictional source");
    expect(source()!.querySelector("pre")!.textContent!.length).toBe(1201);
    expect(source()?.textContent).not.toContain("END-OF-SOURCE");
    await act(async () => [...source()!.querySelectorAll("button")].find(button => button.textContent === "查看完整内容")!.click());
    expect(source()!.querySelector("pre")!.textContent).toBe(artifact.payload.slice(`[E:${recordId}]\n`.length));
  });

  it("keeps code and existing links intact and handles missing references without inventing a source", async () => {
    const missing = `ev-${"a".repeat(32)}`;
    const task = await makeTask(`Known [E:${recordId}]. Missing [E:${missing}].\n\n\`[E:${recordId}]\` and [[E:${recordId}]](https://example.com/existing).`);
    await render(task);
    expect(links().map(link => link.textContent)).toEqual(["[1]", "[2]"]);
    expect(container.querySelector("code")?.textContent).toBe(`[E:${recordId}]`);
    expect(container.querySelector('a[href="https://example.com/existing"]')?.textContent).toBe(`[E:${recordId}]`);
    await act(async () => links()[1].click()); await waitFor("暂时无法核对");
    expect(source()?.querySelector("pre")).toBeNull();
  });

  it("never shows mismatched, corrupted or explicitly invalid sources", async () => {
    const valid = await makeTask();
    const tampered = structuredClone(valid); tampered.evidenceBundle!.artifacts[tampered.evidenceBundle!.records[0].output_sha256].payload = "TAMPERED";
    for (const task of [tampered, { ...valid, ticker: "OTHER" }, { ...valid, analysisDate: "2025-02-13" },
      { ...valid, evidenceBundle: undefined }, { ...valid, evidenceValidation: { status: "invalid" as const, reason: "malformed" as const } }]) {
      await render(task); await act(async () => links()[0].click()); await waitFor("暂时无法核对");
      expect(source()?.querySelector("pre")).toBeNull(); expect(source()?.textContent).not.toContain("TAMPERED");
    }
  });

  it("drops an open source immediately on a changed task or report even if old verification is pending", async () => {
    const first = await makeTask(), second = await makeTask(`Changed report [E:${recordId}]`);
    let resume!: () => void;
    const blocked = new Promise<void>(resolve => { resume = resolve; });
    const digest = webcrypto.subtle.digest.bind(webcrypto.subtle);
    vi.stubGlobal("crypto", { subtle: { digest: async (...args: Parameters<typeof digest>) => { await blocked; return digest(...args); } } });
    await render(first); await act(async () => links()[0].click()); expect(source()?.textContent).toContain("正在读取来源");
    await render(second); expect(source()).toBeNull();
    await act(async () => resume()); expect(source()).toBeNull();
    await act(async () => links()[0].click()); await waitFor("Fictional fixture");
    await render({ ...second, id: "another-task" }); expect(source()).toBeNull();
  });
});
