import { webcrypto } from "node:crypto";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReportVersion } from "@/lib/types";
import type { EvidenceBundle } from "@/features/evidence/types";
import { citationReferences, sha256 } from "@/features/evidence/lib/validation";
import * as evidenceValidation from "@/features/evidence/lib/validation";
import { EvidenceInspector } from "@/features/evidence/components/EvidenceInspector";
import { createFictionalDemoTask } from "../fixtures/fictional-demo";
import { savedEvidenceScope } from "../lib/saved-report-citations";
import { ReportVersionPreview } from "./ReportVersionPreview";
import { ReportVersionsPanel } from "./ReportVersionsPanel";

const recordId = `ev-${"a".repeat(32)}`;
const missingId = `ev-${"b".repeat(32)}`;
const taskId = "saved-task:one/owned";

async function savedVersion(id: string, text: string, number = 1, recordIds = [recordId]): Promise<ReportVersion> {
  const original = createFictionalDemoTask("en").reportVersions[0];
  const runId = number === 1 ? "11111111-1111-4111-8111-111111111111" : "22222222-2222-4222-8222-222222222222";
  const artifacts = await Promise.all(recordIds.map(async (record) => {
    const artifact = { kind: "tool_text" as const, payload: `[E:${record}]\nFictional saved input for ${id}.` };
    return { artifact, hash: await sha256(artifact) };
  }));
  const references = citationReferences(text);
  const unresolved = references.filter((reference) => !recordIds.includes(reference));
  const body: Omit<EvidenceBundle, "bundle_sha256"> = {
    schema_version: 1, run_id: runId, instrument: original.task.ticker,
    analysis_date: original.task.analysisDate, research_as_of: `${original.task.analysisDate}T23:59:59.999999Z`,
    as_of_policy: "analysis_date_end_utc", market_timezone: null, created_at: original.createdAt,
    manifest: {}, manifest_sha256: await sha256({}),
    records: recordIds.map((record, index) => ({ id: record, analyst: "market", tool: "get_stock_data", instrument: original.task.ticker,
      parameters: { ticker: original.task.ticker }, status: "available", fetched_at: original.createdAt,
      output_sha256: artifacts[index].hash, sources: [], attempts: [] })),
    artifacts: Object.fromEntries(artifacts.map(({ hash, artifact }) => [hash, artifact])),
    citation_audit: { market_report: { referenced_ids: references, unresolved_ids: unresolved,
      status: unresolved.length ? "unresolved" : references.length ? "resolved" : "none" } },
  };
  return { ...original, id, runId, versionNumber: number, reportSections: { market_report: text },
    evidenceBundle: { ...body, bundle_sha256: await sha256(body) } };
}

describe("saved report citation navigation", () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("crypto", webcrypto);
    container = document.createElement("div"); document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals();
  });

  function renderSaved(version: ReportVersion, owner = taskId) {
    return createElement("div", null,
      createElement(ReportVersionPreview, { version, taskId: owner, origin: "analysis", language: "en" }),
      createElement("details", { "data-test-evidence-container": "saved" },
        createElement("summary", null, "Saved evidence details"),
        createElement(EvidenceInspector, { bundle: version.evidenceBundle, invalid: version.evidenceValidation,
          reports: version.reportSections, language: "en", recordScope: savedEvidenceScope(owner, version.id) })),
      createElement(EvidenceInspector, { bundle: version.evidenceBundle, reports: version.reportSections, language: "en" }));
  }
  const citationLinks = () => [...container.querySelectorAll<HTMLAnchorElement>('a[aria-label^="View evidence in this saved version:"]')];
  async function waitForCitation() {
    await vi.waitFor(async () => { await act(async () => {}); expect(citationLinks()).toHaveLength(1); });
  }
  const savedRecord = (version: ReportVersion, owner = taskId) => document.getElementById(`${savedEvidenceScope(owner, version.id)}:${recordId}`) as HTMLDetailsElement;

  it("opens only the requested source, returns focus on close, and follows only the selected version", async () => {
    const first = await savedVersion("deferred-first", `First [E:${recordId}].`);
    const second = await savedVersion("deferred-second", `Second [E:${recordId}].`, 2);
    const task = { ...createFictionalDemoTask("en"), id: taskId, reportVersions: [first, second] };
    const frozen = JSON.stringify(task);
    await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
    await waitForCitation();
    const checks = () => container.querySelector("#selected-report-evidence");
    expect(checks()).toBeNull();
    expect(savedRecord(second)).toBeNull();
    const oldLink = citationLinks()[0];
    await act(async () => oldLink.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    expect(checks()).toBeNull();
    const source = () => container.querySelector<HTMLElement>('aside[aria-label="Referenced source"]');
    await vi.waitFor(async () => { await act(async () => {}); expect(source()?.textContent).toContain("Fictional saved input for deferred-second."); });
    expect(document.activeElement).toBe(source());
    expect(checks()).toBeNull();
    expect(container.textContent).not.toContain("Output format quality");
    expect(container.textContent).not.toContain("Immutable research memory");
    expect(decodeURIComponent(oldLink.getAttribute("href")!.slice(1))).toBe(source()!.id);
    await act(async () => source()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(source()).toBeNull();
    expect(document.activeElement).toBe(oldLink);
    expect(savedRecord(second)).toBeNull();
    const select = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    await act(async () => { select.value = first.id; select.dispatchEvent(new Event("change", { bubbles: true })); });
    await waitForCitation();
    await act(async () => oldLink.click());
    expect(checks()).toBeNull();
    expect(savedRecord(first)).toBeNull();
    await act(async () => citationLinks()[0].click());
    await vi.waitFor(async () => { await act(async () => {}); expect(source()?.textContent).toContain("Fictional saved input for deferred-first."); });
    expect(document.activeElement).toBe(source());
    expect(savedRecord(second)).toBeNull();
    expect(container.textContent).not.toContain("Fictional saved input for deferred-second.");
    await act(async () => source()!.querySelector("button")!.click());
    expect(source()).toBeNull();
    expect(document.activeElement).toBe(citationLinks()[0]);
    expect(JSON.stringify(task)).toBe(frozen);
  });

  it("reads without hashing but verifies deferred references before exposing their source", async () => {
    const valid = await savedVersion("deferred-corrupt", `Statement [E:${recordId}].`);
    const version = { ...valid, evidenceBundle: { ...valid.evidenceBundle!, bundle_sha256: "0".repeat(64) } };
    const task = { ...createFictionalDemoTask("en"), id: taskId, reportVersions: [version] };
    const verify = vi.spyOn(evidenceValidation, "verifyEvidenceBundle");
    try {
      await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
      await waitForCitation();
      expect(verify).not.toHaveBeenCalled();
      expect(savedRecord(version)).toBeNull();
      await act(async () => citationLinks()[0].click());
      await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toContain("This reference cannot be checked."); });
      expect(verify).toHaveBeenCalled();
      expect(savedRecord(version)).toBeNull();
      expect(document.activeElement?.textContent).toContain("This reference cannot be checked.");
      expect(container.textContent).not.toContain("Fictional saved input for deferred-corrupt");
    } finally { verify.mockRestore(); }
  });

  it("keeps source reading isolated from full audit tools and avoids duplicate source destinations", async () => {
    const version = await savedVersion("two-sources", `First [E:${recordId}], second [E:${missingId}].`, 1, [recordId, missingId]);
    const task = { ...createFictionalDemoTask("en"), id: taskId, reportVersions: [version] };
    const verify = vi.spyOn(evidenceValidation, "verifyEvidenceBundle");
    try {
      await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
      expect(verify).not.toHaveBeenCalled();
      expect(container.textContent).not.toContain("Version and run metadata");
      await act(async () => citationLinks()[1].click());
      const source = () => container.querySelector<HTMLElement>('aside[aria-label="Referenced source"]')!;
      await vi.waitFor(async () => { await act(async () => {}); expect(source().textContent).toContain("Fictional saved input for two-sources."); });
      expect(source().querySelector("h4")?.textContent).toBe("Source 2");
      expect(source().querySelectorAll("pre")).toHaveLength(1);
      expect(verify).toHaveBeenCalledTimes(1);
      expect(container.querySelector('details[data-evidence-record-id]')).toBeNull();
      const menuLink = container.querySelector<HTMLAnchorElement>('a[href="#selected-report-evidence"]')!;
      await act(async () => { menuLink.closest("details")!.open = true; menuLink.click(); });
      await vi.waitFor(async () => {
        await act(async () => {});
        expect(container.querySelector("#selected-report-evidence")).not.toBeNull();
      });
      const technical = container.querySelector("#selected-report-evidence")!;
      expect(source()).toBeNull();
      expect(technical.textContent).toContain("Version and run metadata");
      expect(technical.textContent).toContain("Output format quality");
      expect(savedRecord(version)).not.toBeNull();
      const ids = [...container.querySelectorAll("[id]")].map(element => element.id);
      expect(new Set(ids).size).toBe(ids.length);
      await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === "Back to report")!.click());
      expect(container.querySelector("#selected-report-evidence")).toBeNull();
      expect(source()).toBeNull();
      await act(async () => citationLinks()[1].click());
      await vi.waitFor(async () => { await act(async () => {}); expect(source().textContent).toContain("Fictional saved input for two-sources."); });
      await act(async () => source().querySelector("button")!.click());
      expect(document.activeElement).toBe(citationLinks()[1]);
    } finally { verify.mockRestore(); }
  });

  it("does not let a late verification move focus after the reader switches versions", async () => {
    const first = await savedVersion("late-first", `First [E:${recordId}].`);
    const second = await savedVersion("late-second", `Second [E:${recordId}].`, 2);
    const task = { ...createFictionalDemoTask("en"), id: taskId, reportVersions: [first, second] };
    const digest = webcrypto.subtle.digest.bind(webcrypto.subtle);
    let release!: () => void;
    const blocked = new Promise<void>(resolve => { release = resolve; });
    vi.stubGlobal("crypto", { subtle: { digest: async (...args: Parameters<typeof digest>) => { await blocked; return digest(...args); } } });
    try {
      await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
      await waitForCitation();
      await act(async () => citationLinks()[0].click());
      expect(container.textContent).toContain("Reading source…");
      expect(savedRecord(second)).toBeNull();
      const select = container.querySelector<HTMLSelectElement>("#report-version-select")!;
      await act(async () => { select.focus(); select.value = first.id; select.dispatchEvent(new Event("change", { bubbles: true })); });
      await act(async () => release());
      await act(async () => {});
      expect(document.activeElement).toBe(select);
      expect(savedRecord(first)).toBeNull();
      expect(savedRecord(second)).toBeNull();
      expect(container.querySelector('aside[aria-label="Referenced source"]')).toBeNull();
      expect(container.textContent).not.toContain("Reading source…");
    } finally { release(); }
  });

  it("keeps malformed deferred target lists as plain report text", async () => {
    const valid = await savedVersion("malformed-targets", `Saved statement [E:${recordId}].`);
    for (const records of [null, [null], [{ id: 12 }], [{ id: "not-a-record-id" }]]) {
      const version = { ...valid, evidenceBundle: { ...valid.evidenceBundle!, records } } as unknown as ReportVersion;
      const task = { ...createFictionalDemoTask("en"), id: taskId, reportVersions: [version] };
      await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
      expect(citationLinks()).toHaveLength(0);
      expect(container.querySelector("#selected-report-body")?.textContent).toContain(`[E:${recordId}]`);
    }
  });

  it("reads the saved decision first and parses secondary reports only when opened", async () => {
    const original = createFictionalDemoTask("en").reportVersions[0];
    const version = { ...original, evidenceBundle: undefined, reportSections: { final_trade_decision: "OWNED-SAVED-DECISION", market_report: "OWNED-SECONDARY-RESEARCH" } };
    const frozen = JSON.stringify(version);
    await act(async () => root.render(createElement(ReportVersionPreview, { version, taskId, origin: "analysis", language: "en" })));
    expect(container.textContent).toContain("OWNED-SAVED-DECISION"); expect(container.textContent).not.toContain("OWNED-SECONDARY-RESEARCH");
    expect(container.querySelector('details[aria-label="Analyst Reports"]')).toBeNull();
    const analysis = [...container.querySelectorAll<HTMLDetailsElement>("details")].find(details => details.querySelector("summary")?.textContent === "Read full analysis")!;
    await act(async () => { analysis.open = true; analysis.dispatchEvent(new Event("toggle")); });
    const secondary = [...container.querySelectorAll<HTMLDetailsElement>("details")].find((item) => item.getAttribute("aria-label"))!;
    await act(async () => { secondary.open = true; secondary.dispatchEvent(new Event("toggle")); });
    expect(secondary.textContent).toContain("OWNED-SECONDARY-RESEARCH"); expect(JSON.stringify(version)).toBe(frozen);
    const next = { ...version, id: "next-version", reportSections: { final_trade_decision: "NEXT-DECISION", market_report: "NEXT-RESEARCH" } };
    await act(async () => root.render(createElement(ReportVersionPreview, { version: next, taskId, origin: "analysis", language: "en" })));
    expect(container.textContent).toContain("NEXT-DECISION");
    expect(container.textContent).not.toContain("OWNED-SECONDARY-RESEARCH");
    expect(container.textContent).not.toContain("NEXT-RESEARCH");
    expect(container.querySelector('details[aria-label="Analyst Reports"]')).toBeNull();
  });

  it("opens and focuses the actual saved record on click or Enter without opening its live counterpart", async () => {
    const version = await savedVersion("version:one/owned", `Saved statement [E:${recordId}].`);
    const original = JSON.stringify(version);
    await act(async () => root.render(renderSaved(version)));
    await waitForCitation();
    await vi.waitFor(async () => { await act(async () => {}); expect(savedRecord(version)).not.toBeNull(); expect(document.getElementById(recordId)).not.toBeNull(); });
    const target = savedRecord(version);
    expect(citationLinks()[0].textContent).toBe("[1]");
    expect(citationLinks()[0].getAttribute("aria-label")).not.toContain(recordId);
    expect(target.querySelector("summary")?.textContent).toBe("[1] get_stock_data · available");
    const enclosing = target.closest<HTMLDetailsElement>('details[data-test-evidence-container="saved"]')!;
    const live = document.getElementById(recordId) as HTMLDetailsElement;
    expect(decodeURIComponent(citationLinks()[0].getAttribute("href")!.slice(1))).toBe(target.id);
    for (const activate of ["click", "Enter"] as const) {
      target.open = false; enclosing.open = false; live.open = false;
      const link = citationLinks()[0]; link.focus();
      await act(async () => {
        if (activate === "click") link.click();
        else link.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      });
      expect(target.open).toBe(true); expect(enclosing.open).toBe(true);
      expect(document.activeElement).toBe(target); expect(live.open).toBe(false);
      await vi.waitFor(async () => { await act(async () => {}); expect(target.textContent).toContain("Effective request parameters"); });
    }
    expect(target.querySelector("pre")).toBeNull();
    const payload = target.querySelector<HTMLDetailsElement>("details")!;
    await act(async () => { payload.open = true; payload.dispatchEvent(new Event("toggle")); });
    expect(payload.querySelector("pre")?.textContent).toBe(version.evidenceBundle!.artifacts[version.evidenceBundle!.records[0].output_sha256].payload);
    expect(JSON.stringify(version)).toBe(original);
  });

  it("drops the old selection's links immediately and binds only the new task and version after verification", async () => {
    const first = await savedVersion("saved-v1", `First [E:${recordId}].`);
    const second = await savedVersion("saved-v2", `Second [E:${recordId}].`, 2);
    await act(async () => root.render(renderSaved(first))); await waitForCitation();
    await vi.waitFor(async () => { await act(async () => {}); expect(savedRecord(first)).not.toBeNull(); });
    const oldLink = citationLinks()[0], oldTarget = savedRecord(first), oldTargetId = oldTarget.id;
    oldTarget.open = false;
    // The same component must not retain a verified old-bundle receipt while the
    // next bundle is checking. A checking frame is observed with WebCrypto held.
    const digest = webcrypto.subtle.digest.bind(webcrypto.subtle);
    let resume!: () => void;
    const blocked = new Promise<void>((resolve) => { resume = resolve; });
    vi.stubGlobal("crypto", { subtle: { digest: async (...args: Parameters<typeof digest>) => { await blocked; return digest(...args); } } });
    await act(async () => { root.render(renderSaved(second)); });
    expect(citationLinks()).toHaveLength(0);
    await act(async () => oldLink.click()); expect(oldTarget.open).toBe(false);
    await act(async () => { resume(); }); await waitForCitation();
    await vi.waitFor(async () => { await act(async () => {}); expect(savedRecord(second)).not.toBeNull(); });
    const current = savedRecord(second);
    expect(decodeURIComponent(citationLinks()[0].getAttribute("href")!.slice(1))).toBe(current.id);
    expect(current.id).not.toBe(oldTargetId);
    expect(document.getElementById(oldTargetId)).toBeNull();
    await act(async () => citationLinks()[0].click());
    expect(current.open).toBe(true); expect(document.activeElement).toBe(current);
    expect(container.querySelector('[aria-label="Report version v2 preview"]')?.textContent).toContain("Second [1]");
    const otherTask = "saved-task:two/owned";
    await act(async () => root.render(renderSaved(second, otherTask)));
    await vi.waitFor(async () => {
      await act(async () => {});
      const href = citationLinks()[0]?.getAttribute("href");
      expect(href && decodeURIComponent(href.slice(1))).toBe(`${savedEvidenceScope(otherTask, second.id)}:${recordId}`);
    });
    expect(document.getElementById(`${savedEvidenceScope(taskId, second.id)}:${recordId}`)).toBeNull();
  });

  it("keeps one number per saved source across repeated citations without rewriting saved prose", async () => {
    const version = await savedVersion("numbered", `Second [E:${missingId}], first [E:${recordId}], second again [E:${missingId}].`, 1, [recordId, missingId]);
    const original = JSON.stringify(version);
    await act(async () => root.render(renderSaved(version)));
    await vi.waitFor(async () => { await act(async () => {}); expect(citationLinks()).toHaveLength(3); });
    expect(citationLinks().map(link => link.textContent)).toEqual(["[2]", "[1]", "[2]"]);
    expect(citationLinks()[0].getAttribute("href")).toBe(citationLinks()[2].getAttribute("href"));
    expect(citationLinks()[0].getAttribute("href")).not.toBe(citationLinks()[1].getAttribute("href"));
    expect(JSON.stringify(version)).toBe(original);
  });

  it("leaves unresolved or malformed tokens, code and existing Markdown links unchanged while retaining external-link defaults", async () => {
    const text = `Prose [E:${recordId}]. Missing [E:${missingId}]. Invalid [E:bad-id].\n\nInline \`[E:${recordId}]\`.\n\n\`\`\`text\n[E:${recordId}]\n\`\`\`\n\n[[E:${recordId}]](https://example.com/existing) and [External](https://example.com/research).`;
    const version = await savedVersion("mixed-prose", text);
    await act(async () => root.render(renderSaved(version))); await waitForCitation();
    const preview = container.querySelector('[aria-label="Report version v1 preview"]')!;
    expect([...preview.querySelectorAll("code")].map((code) => code.textContent?.trim())).toEqual([`[E:${recordId}]`, `[E:${recordId}]`]);
    expect(preview.textContent).toContain(`[E:${missingId}]`); expect(preview.textContent).toContain("[E:bad-id]");
    const existing = preview.querySelector<HTMLAnchorElement>('a[href="https://example.com/existing"]')!;
    expect(existing.textContent).toBe(`[E:${recordId}]`); expect(existing.hasAttribute("aria-label")).toBe(false);
    const external = preview.querySelector<HTMLAnchorElement>('a[href="https://example.com/research"]')!;
    expect(external.textContent).toBe("External"); expect(external.hasAttribute("target")).toBe(false);
    expect(external.hasAttribute("rel")).toBe(false);
    expect(preview.querySelectorAll("a")).toHaveLength(3);
  });

  it("creates no citation links for missing, explicitly invalid, mismatched or content-invalid saved evidence", async () => {
    const valid = await savedVersion("invalid-source", `[E:${recordId}]`);
    await act(async () => root.render(renderSaved(valid))); await waitForCitation();
    const cases: { version: ReportVersion; observed: string }[] = [
      { version: { ...valid, evidenceBundle: undefined }, observed: "No evidence saved for this version" },
      { version: { ...valid, evidenceValidation: { status: "invalid", reason: "malformed" } }, observed: "Invalid evidence bundle; verification failed" },
      { version: { ...valid, runId: "33333333-3333-4333-8333-333333333333" }, observed: "Content hashes verified" },
      { version: { ...valid, reportSections: { market_report: `[E:${recordId}] and [E:${missingId}]` } }, observed: "citation_mismatch" },
      { version: { ...valid, evidenceBundle: { ...valid.evidenceBundle!, bundle_sha256: "0".repeat(64) } }, observed: "hash_mismatch" },
    ];
    for (const { version, observed } of cases) {
      await act(async () => root.render(renderSaved(version)));
      expect(citationLinks()).toHaveLength(0);
      await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toContain(observed); });
      expect(citationLinks()).toHaveLength(0);
      expect(container.querySelector('[aria-label="Report version v1 preview"]')?.textContent).toContain(`[E:${recordId}]`);
    }
  });
});
