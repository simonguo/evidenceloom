import { webcrypto } from "node:crypto";
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { TaskCenterProvider, useTaskCenter } from "./context";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { verifyResearchRequest, type VerificationRequest } from "@/features/persistence/research-verification-protocol";

vi.mock("@/lib/runtime", () => ({
  isTauriRuntime: () => false,
  defaultRuntimeInfo: () => ({}),
  getRuntimeAdapter: () => ({ getRuntimeInfo: async () => ({}) }),
}));

afterEach(() => { window.localStorage.clear(); vi.unstubAllGlobals(); });

it("disposes replayed hydration and only publishes the current worker's verified snapshot", async () => {
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const workers: HydrationWorker[] = [];
  class HydrationWorker {
    onmessage: ((event: MessageEvent) => void) | null = null;
    onerror = null;
    onmessageerror = null;
    request!: VerificationRequest;
    late!: (event: MessageEvent) => void;
    terminate = vi.fn();
    constructor() { workers.push(this); }
    postMessage(request: VerificationRequest) { this.request = structuredClone(request); this.late = this.onmessage!; }
  }
  vi.stubGlobal("Worker", HydrationWorker);
  const task = createFictionalDemoTask("en");
  window.localStorage.setItem("evidenceloom.analysisTasks.v1", JSON.stringify([task]));
  let center!: ReturnType<typeof useTaskCenter>;
  function Consumer() { center = useTaskCenter(); return null; }
  const element = document.createElement("div"), root = createRoot(element);
  try {
    await act(async () => root.render(createElement(StrictMode, null,
      createElement(TaskCenterProvider, null, createElement(Consumer)))));
    expect(workers).toHaveLength(2);
    expect(workers[0].terminate).toHaveBeenCalledTimes(1);
    expect(center.hydrated).toBe(false);
    await act(async () => workers[0].late({ data: await verifyResearchRequest(workers[0].request) } as MessageEvent));
    expect(center.hydrated).toBe(false);
    expect(center.tasks).toEqual([]);
    await act(async () => workers[1].onmessage?.({ data: await verifyResearchRequest(workers[1].request) } as MessageEvent));
    expect(center.hydrated).toBe(true);
    expect(center.tasks.map(value => value.id)).toEqual([task.id]);
    expect(workers[1].terminate).toHaveBeenCalledTimes(1);
  } finally { await act(async () => root.unmount()); }
});
