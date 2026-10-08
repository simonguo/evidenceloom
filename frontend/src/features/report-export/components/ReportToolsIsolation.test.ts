import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { ReportVersionsPanel } from "./ReportVersionsPanel";
import { createFictionalDemoTask } from "../fixtures/fictional-demo";
import type { SavedReportToolsProps } from "../saved-report-tools-types";

const loading = vi.hoisted(() => {
  const gate = () => {
    let resolve!: () => void;
    const promise = new Promise<void>(done => { resolve = done; });
    return { promise, resolve, attempts: 0 };
  };
  return { comparison: gate(), numeric: gate(), technical: gate() };
});
vi.mock("./SavedReportComparisonTools", async () => {
  loading.comparison.attempts++;
  await loading.comparison.promise;
  return { SavedReportComparisonTools: ({ version }: SavedReportToolsProps) => createElement("p", null, `Comparison: ${version.id}`) };
});
vi.mock("./SavedReportNumericTools", async () => {
  loading.numeric.attempts++;
  await loading.numeric.promise;
  return { SavedReportNumericTools: ({ version }: SavedReportToolsProps) => createElement("p", null, `Numeric: ${version.id}`) };
});
vi.mock("./SavedReportTechnicalTools", async () => {
  loading.technical.attempts++;
  throw new Error("Technical chunk unavailable");
});

it("loads only the requested tool and isolates pending results and failures while switching reports", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const task = createFictionalDemoTask("en"), first = task.reportVersions[0];
  task.reportVersions.push({ ...first, id: "later", versionNumber: 2 });
  const container = document.createElement("div"), root = createRoot(container);
  document.body.append(container);
  const open = async (id: string) => act(async () => {
    container.querySelector<HTMLAnchorElement>(`a[href="#selected-report-${id}"]`)!.click();
  });
  const settle = async (assert: () => void) => vi.waitFor(async () => { await act(async () => {}); assert(); });
  try {
    await act(async () => root.render(createElement(ReportVersionsPanel, { task, language: "en" })));
    expect(Object.values(loading).map(value => value.attempts)).toEqual([0, 0, 0]);
    await open("comparison");
    await settle(() => expect(loading.comparison.attempts).toBe(1));
    expect(loading.numeric.attempts).toBe(0); expect(loading.technical.attempts).toBe(0);
    await open("review");
    await settle(() => expect(loading.numeric.attempts).toBe(1));
    await act(async () => loading.comparison.resolve());
    expect(container.textContent).not.toContain("Comparison:");
    expect(container.textContent).toContain("Loading review tools");
    const select = container.querySelector<HTMLSelectElement>("#report-version-select")!;
    await act(async () => { select.value = first.id; select.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => loading.numeric.resolve());
    await settle(() => expect(container.textContent).toContain(`Numeric: ${first.id}`));
    expect(loading.technical.attempts).toBe(0);
    await open("comparison");
    expect(container.textContent).toContain(`Comparison: ${first.id}`);
    expect(container.textContent).not.toContain("Loading review tools");
    await open("evidence");
    await settle(() => expect(container.textContent).toContain("Review tools could not be loaded."));
    expect(container.querySelector('[role="alert"] button')?.textContent).toBe("Retry");
    await open("comparison");
    expect(container.textContent).toContain(`Comparison: ${first.id}`);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(loading.comparison.attempts).toBe(1); expect(loading.numeric.attempts).toBe(1);
  } finally {
    await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals();
  }
});
