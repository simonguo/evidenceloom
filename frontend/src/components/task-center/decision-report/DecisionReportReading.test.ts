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
