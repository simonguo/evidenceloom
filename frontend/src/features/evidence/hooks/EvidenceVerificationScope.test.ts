import { webcrypto } from "node:crypto";
import { act, createElement, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import fixture from "../../../../../tests/fixtures/evidence_bundle_v1.json";
import * as validation from "../lib/validation";
import type { EvidenceBundle } from "../types";
import { EvidenceVerificationScope, useEvidenceVerification } from "./EvidenceVerificationScope";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("shares exact inputs, hides old receipts synchronously, and rejects late completion from a replaced version", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); vi.stubGlobal("crypto", webcrypto);
  const verify = validation.verifyEvidenceBundle, releases: (() => void)[] = [];
  const spy = vi.spyOn(validation, "verifyEvidenceBundle").mockImplementation(async (...args) => {
    await new Promise<void>(resolve => releases.push(resolve)); return verify(...args);
  });
  const source = validation.copyEvidenceBundle(fixture), reports = {};
  const corrupt = structuredClone(source); corrupt.artifacts[corrupt.records[0].output_sha256].payload += " changed";
  const next = structuredClone(source), commits: string[] = [];
  const container = document.createElement("div"); document.body.append(container); const root = createRoot(container);
  function Probe({ bundle, label }: { bundle: EvidenceBundle; label: string }) {
    const result = useEvidenceVerification(bundle, undefined, reports);
    useLayoutEffect(() => { commits.push(`${label}:${result.check.status}`); });
    return createElement("span", null, `${label}:${result.check.status}`);
  }
  const render = (bundle: EvidenceBundle, label: string) => act(async () => root.render(createElement(EvidenceVerificationScope, { bundle, reports,
    children: [createElement(Probe, { key: "a", bundle, label }), createElement(Probe, { key: "b", bundle, label })] })));
  const wait = async (text: string) => vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toBe(text.repeat(2)); });
  try {
    await render(source, "first"); expect(spy).toHaveBeenCalledTimes(1);
    releases[0](); await wait("first:verified");
    commits.length = 0;
    await render(corrupt, "replaced"); expect(commits[0]).toBe("replaced:checking");
    expect(container.textContent).not.toContain("verified");
    await render(next, "latest"); expect(spy).toHaveBeenCalledTimes(3);
    releases[2](); await wait("latest:verified");
    releases[1](); await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(container.textContent).toBe("latest:verified".repeat(2));
    await render(next, "same input"); expect(spy).toHaveBeenCalledTimes(3);
  } finally { await act(async () => root.unmount()); container.remove(); }
});

it("does not share a check with a child requesting a different report binding", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); vi.stubGlobal("crypto", webcrypto);
  const spy = vi.spyOn(validation, "verifyEvidenceBundle");
  const bundle = validation.copyEvidenceBundle(fixture), reports = {}, changed = { market_report: "[E:missing-id]" };
  const container = document.createElement("div"); const root = createRoot(container);
  function Probe() { return createElement("span", null, useEvidenceVerification(bundle, undefined, changed).check.status); }
  try {
    await act(async () => root.render(createElement(EvidenceVerificationScope, { bundle, reports, children: createElement(Probe) })));
    await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toBe("invalid"); });
    expect(spy).toHaveBeenCalledTimes(2);
  } finally { await act(async () => root.unmount()); }
});
