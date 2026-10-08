import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReportReadingSession, useReportDisclosure } from "./ReportReadingSession";

describe("report reading session boundaries", () => {
  let element: HTMLDivElement, root: Root;
  let disclosure: ReturnType<typeof useReportDisclosure>;
  const a = {}, b = {}, firstTask = {}, recreatedTask = {};
  function Content({ identity }: { identity: object }) {
    disclosure = useReportDisclosure("market", identity);
    return createElement("span", null, disclosure.expanded ? "expanded" : "folded");
  }
  const render = (identity: object, scope: object, visible = true) => act(async () => root.render(
    createElement(ReportReadingSession, { identity, scope, children: visible
      ? createElement(ReportReadingSession, { identity, children: createElement(Content, { identity }) }) : null }),
  ));
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element);
  });
  afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.unstubAllGlobals(); });
  it("shares the task-owned state across nested report mounts", async () => {
    await render(a, firstTask); await act(async () => disclosure.onChange(true));
    await render(a, firstTask, false); expect(element.textContent).toBe("");
    await render(a, firstTask); expect(element.textContent).toBe("expanded");
    await render(a, recreatedTask); expect(element.textContent).toBe("folded");
  });
  it("ignores old disclosure events after a version roundtrip or task recreation", async () => {
    await render(a, firstTask); const staleVersionEvent = disclosure.onChange;
    await render(b, firstTask); await render(a, firstTask);
    await act(async () => staleVersionEvent(true)); expect(element.textContent).toBe("folded");
    await act(async () => disclosure.onChange(true)); expect(element.textContent).toBe("expanded");
    const staleTaskEvent = disclosure.onChange;
    await render(a, recreatedTask);
    await act(async () => staleTaskEvent(true)); expect(element.textContent).toBe("folded");
  });
});
