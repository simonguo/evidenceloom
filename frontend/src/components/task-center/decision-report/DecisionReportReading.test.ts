import { act, createElement, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { DecisionReportReading } from "./DecisionReportReading";
import type { ReportMarkdown } from "../components/ReportMarkdown";

const seen = vi.hoisted(() => ({ content: [] as string[] }));
vi.mock("../components/ReportMarkdown", async (original) => {
  const originalMarkdown = await original<typeof import("../components/ReportMarkdown")>();
  return { ReportMarkdown: (props: ComponentProps<typeof ReportMarkdown>) => {
    seen.content.push(props.content);
    return createElement(originalMarkdown.ReportMarkdown, props);
  } };
});

it.each(["en", "zh"] as const)("keeps nested risks, action conditions and conflicting ratings visible by default in %s", async (language) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.createElement("div"), root = createRoot(element);
  const content = `**Rating**: Hold\n\n## Executive Summary\n\nWait for confirmation.\n\n## Investment Thesis\n\n${"Fictional detailed reasoning. ".repeat(100)}\n\n### Main Risks\n\nCancellation remains possible.\n\n### Review Conditions\n\nRead the [acceptance announcement](https://example.com/acceptance) before entry.\n\n### Rating\n\nSell`;
  try {
    await act(async () => root.render(createElement(DecisionReportReading, { content, identity: {}, language })));
    expect(element.textContent).toContain("Cancellation remains possible.");
    expect(element.textContent).toContain("before entry.");
    expect(element.textContent).toContain("Sell");
    expect(element.querySelector("a")?.getAttribute("href")).toBe("https://example.com/acceptance");
    expect(element.querySelector('button[aria-expanded]')).toBeNull();
  } finally { await act(async () => root.unmount()); vi.unstubAllGlobals(); }
});

it("shows the next action and its source in the default brief while deferring the long thesis", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.createElement("div"), root = createRoot(element);
  const content = `**Executive Summary**: Wait for confirmation.\n\n## Main Risks\n\nThe contract may be cancelled.\n\n## Next Steps\n\nCheck the [acceptance announcement](https://example.com/acceptance) before considering entry.\n\n## Investment Thesis\n\n${"Detailed reasoning. ".repeat(1000)}`;
  try {
    seen.content = [];
    await act(async () => root.render(createElement(DecisionReportReading, { content, identity: {}, language: "zh" })));
    expect([...element.querySelectorAll("h2")].map(node => node.textContent)).toEqual(["主要风险", "下一步"]);
    expect(element.textContent).toContain("before considering entry.");
    expect(element.querySelector("a")?.getAttribute("href")).toBe("https://example.com/acceptance");
    expect(seen.content).not.toContain(content);
    await act(async () => element.querySelector("button")!.click());
    expect(seen.content).toContain(content);
    expect(element.textContent).toContain("Detailed reasoning.");
  } finally { await act(async () => root.unmount()); vi.unstubAllGlobals(); }
});

it("parses full reasoning only on request, preserves focus and resets on a changed report identity", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div"); document.body.appendChild(container);
  const root = createRoot(container), onViewChange = vi.fn(), identity = {};
  const content = `**Executive Summary**: Original summary with a limitation.\n\n**Investment Thesis**: ${"Long fictional reasoning. ".repeat(1000)} END-OF-REPORT`;
  const render = (selected: object, text = content) => act(async () => root.render(createElement(DecisionReportReading, { content: text, identity: selected, language: "en", onViewChange })));
  try {
    seen.content = []; await render(identity);
    expect(container.textContent).toContain("Original summary with a limitation.");
    expect(container.textContent).not.toContain("END-OF-REPORT");
    expect(seen.content).not.toContain(content);
    const toggle = container.querySelector("button")!; toggle.focus();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await act(async () => toggle.click());
    expect(container.textContent).toContain("END-OF-REPORT");
    expect(seen.content).toContain(content);
    expect(document.activeElement).toBe(toggle); expect(toggle.getAttribute("aria-expanded")).toBe("true");
    await act(async () => toggle.click());
    expect(container.textContent).not.toContain("END-OF-REPORT"); expect(document.activeElement).toBe(toggle);
    await act(async () => toggle.click()); await render({});
    expect(container.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");
    expect(container.textContent).not.toContain("END-OF-REPORT");
    const changed = content.replace("Original summary", "Changed summary"); await render(identity, changed);
    expect(container.textContent).toContain("Changed summary"); expect(container.textContent).not.toContain("END-OF-REPORT");
    expect(onViewChange).toHaveBeenCalledTimes(3);
    expect(content).toContain("Original summary");
  } finally { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals(); }
});
