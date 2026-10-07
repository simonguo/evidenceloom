import { webcrypto } from "node:crypto";
import { writeFileSync } from "node:fs";
import { act, createElement, Profiler } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import fixture from "../../../../../tests/fixtures/evidence_bundle_v1.json";
import { copyEvidenceBundle, sha256 } from "../lib/validation";
import { EvidenceInspector } from "./EvidenceInspector";

it("measures a large saved bundle without changing its contents", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); vi.stubGlobal("crypto", webcrypto);
  const bundle = copyEvidenceBundle(fixture), original = bundle.records[0];
  bundle.records = []; bundle.artifacts = {}; bundle.citation_audit = {};
  for (let index = 0; index < 64; index++) {
    const id = `ev-${index.toString(16).padStart(32, "0")}`;
    const artifact = { kind: "tool_text" as const, payload: `[E:${id}]\n${"Fictional offline research input. ".repeat(1024)}` };
    const hash = await sha256(artifact);
    bundle.artifacts[hash] = artifact;
    bundle.records.push({ ...original, id, output_sha256: hash, sources: [], attempts: [] });
  }
  const { bundle_sha256: _, ...body } = bundle; bundle.bundle_sha256 = await sha256(body);
  const frozen = JSON.stringify(bundle), reports = {};
  const samples: { renderMs: number; textBytes: number; payloadNodes: number }[] = [];
  try {
    for (let sample = 0; sample < 3; sample++) {
      const container = document.createElement("div"); document.body.append(container); const root = createRoot(container);
      let renderMs = 0;
      try {
        await act(async () => root.render(createElement(Profiler, { id: "evidence", onRender: (_id, _phase, duration) => { renderMs += duration; } },
          createElement(EvidenceInspector, { bundle, reports, language: "en", recordScope: "owned-performance" }))));
        await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toContain("Content hashes verified"); });
        samples.push({ renderMs: Math.round(renderMs * 100) / 100, textBytes: container.textContent!.length, payloadNodes: container.querySelectorAll("pre").length });
        expect(container.querySelectorAll("pre")).toHaveLength(0);
        expect(container.textContent).not.toContain("Fictional offline research input.");
        expect(container.querySelectorAll("[data-evidence-record-id]")).toHaveLength(64);
      } finally { await act(async () => root.unmount()); container.remove(); }
    }
    expect(JSON.stringify(bundle)).toBe(frozen);
    if (process.env.EVIDENCELOOM_RENDER_BENCHMARK) writeFileSync(process.env.EVIDENCELOOM_RENDER_BENCHMARK, JSON.stringify({ bundleBytes: frozen.length, samples }, null, 2));
  } finally { vi.unstubAllGlobals(); }
});
