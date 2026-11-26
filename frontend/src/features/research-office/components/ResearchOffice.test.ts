import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalysisTask } from "@/lib/types";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { ResearchOffice } from "./ResearchOffice";

vi.mock("next/dynamic", () => ({ default: () => ({ selected, onSelect }: { selected: string; onSelect: (agent: string) => void }) =>
  createElement("button", { "data-scene-selected": selected, onClick: () => onSelect("Market Analyst") }, "Select market in 3D") }));
vi.mock("@/components/task-center/components/AgentProcessDrawer", () => ({ AgentProcessDrawer: ({ agent, onClose }: { agent: string; onClose: () => void }) =>
  createElement("div", { role: "dialog", "aria-label": agent }, agent, createElement("button", { onClick: onClose }, "Close role details")) }));

describe("research office follows progress without interrupting a reader", () => {
  let container: HTMLDivElement, root: Root, task: AnalysisTask;
  const render = async (statuses: AnalysisTask["agentStatuses"], identity?: string) => {
    task = { ...task, agentStatuses: statuses };
    await act(async () => root.render(createElement(ResearchOffice, { task, status: "running", language: "en", identity })));
  };
  const selected = () => container.querySelector("[data-scene-selected]")?.getAttribute("data-scene-selected");
  const click = async (label: string) => act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === label)!.click());
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    task = createFictionalDemoTask("en");
    container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
  });
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

  it("keeps a single office scene and updates the status counts", async () => {
    const counts = () => Object.fromEntries([...container.querySelectorAll("dl > div")].map(row => [
      row.querySelector("dt")?.textContent, row.querySelector("dd")?.textContent,
    ]));
    await render({ "Market Analyst": "in_progress", "News Analyst": "completed", Trader: "pending" });
    expect(counts()).toEqual({ Working: "1", Delivered: "1", Waiting: "1", "Not assigned": "9" });
    expect(container.querySelectorAll("[data-scene-selected]")).toHaveLength(1);
    expect(container.querySelector("header button")).toBeNull();
    await render({ "Market Analyst": "completed", "News Analyst": "completed", Trader: "in_progress" });
    expect(counts()).toMatchObject({ Working: "1", Delivered: "2", Waiting: "0" });
    expect(selected()).toBe("Trader");
  });

  it("continues automatically following while someone reads a different role's details", async () => {
    await render({ "Market Analyst": "in_progress", "News Analyst": "pending" });
    expect(selected()).toBe("Market Analyst");
    await click("Select market in 3D");
    await render({ "Market Analyst": "completed", "News Analyst": "in_progress" });
    expect(selected()).toBe("News Analyst");
    expect(container.querySelector('[role="dialog"]')?.getAttribute("aria-label")).toBe("Market Analyst");
    await click("Close role details");
    await render({ "Market Analyst": "completed", "News Analyst": "completed", Trader: "in_progress" });
    expect(selected()).toBe("Trader");
  });

  it("closes the previous drawer when the run changes", async () => {
    await render({ "Market Analyst": "in_progress" }, "first-run");
    await click("Select market in 3D");
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    await render({ "Market Analyst": "pending", Trader: "in_progress" }, "second-run");
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(selected()).toBe("Trader");
  });
});
