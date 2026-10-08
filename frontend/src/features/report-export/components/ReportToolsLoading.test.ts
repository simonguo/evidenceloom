import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { ReportVersionsPanel } from "./ReportVersionsPanel";
import { createFictionalDemoTask } from "../fixtures/fictional-demo";

const loading = vi.hoisted(() => {
  let reject!: (reason: Error) => void;
  const pending = new Promise<never>((_, fail) => { reject = fail; });
  return { pending, reject, attempts: 0 };
});
vi.mock("./SavedReportTechnicalTools", async () => { loading.attempts += 1; return loading.pending; });

it("keeps reading and version selection usable while tools load or fail", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const task = createFictionalDemoTask("en");
  task.reportVersions.push({ ...task.reportVersions[0], id: "newer", versionNumber: 2,
    reportSections: { final_trade_decision: "Newer saved conclusion." } });
  const container = document.createElement("div"), root = createRoot(container);
  document.body.append(container);
  try {
    await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
    expect(container.textContent).toContain("Newer saved conclusion.");
    expect(loading.attempts).toBe(0);
    const technical = container.querySelector<HTMLAnchorElement>('a[href="#selected-report-evidence"]')!;
    await act(async () => { technical.closest("details")!.open = true; technical.click(); });
    expect(container.textContent).toContain("Loading review tools");
    const select = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    await act(async () => { select.value = task.reportVersions[0].id; select.dispatchEvent(new Event("change", { bubbles: true })); });
    const back = () => [...container.querySelectorAll("button")].find(button => button.textContent === "Back to report")!;
    await act(async () => back().click());
    expect(container.querySelector("#selected-report-body")?.textContent).not.toContain("Newer saved conclusion.");
    await act(async () => loading.reject(new Error("Chunk unavailable")));
    expect(container.querySelector('[role="alert"]')).toBeNull();
    await act(async () => { technical.closest("details")!.open = true; technical.click(); });
    await vi.waitFor(async () => { await act(async () => {}); expect(container.textContent).toContain("Review tools could not be loaded."); });
    expect(container.querySelector('[role="alert"] button')?.textContent).toBe("Retry");
    await act(async () => back().click());
    expect(container.querySelector("#selected-report-body")).not.toBeNull();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  } finally {
    await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals();
  }
});
