import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalysisTask } from "@/lib/types";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { ResearchOffice } from "./ResearchOffice";

vi.mock("next/dynamic", () => ({ default: () => ({ selected, onSelect }: { selected: string; onSelect: (agent: string) => void }) =>
  createElement("button", { "data-scene-selected": selected, onClick: () => onSelect("Market Analyst") }, "Select market in 3D") }));
vi.mock("@/components/task-center/components/StatusPill", () => ({ StatusPill: () => null }));
vi.mock("@/components/task-center/components/AgentProcessDrawer", () => ({ AgentProcessDrawer: ({ agent }: { agent: string }) =>
  createElement("div", { role: "dialog" }, agent) }));

describe("research office follows progress without interrupting a reader", () => {
  let container: HTMLDivElement, root: Root, task: AnalysisTask;
  const render = async (statuses: AnalysisTask["agentStatuses"]) => {
    task = { ...task, agentStatuses: statuses };
    await act(async () => root.render(createElement(ResearchOffice, { task, status: "running", language: "en" })));
  };
  const selected = () => container.querySelector("[data-scene-selected]")?.getAttribute("data-scene-selected");
  const follow = () => [...container.querySelectorAll("button")].find(button => button.textContent === "Follow progress")!;
  const click = async (label: string) => act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === label)!.click());
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    task = createFictionalDemoTask("en");
    container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
  });
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

  it("moves the scene and sidebar with actual role transitions, and can resume after manual selection", async () => {
    await render({ "Market Analyst": "in_progress", "News Analyst": "pending" });
    expect(selected()).toBe("Market Analyst"); expect(follow().getAttribute("aria-pressed")).toBe("true");
    await render({ "Market Analyst": "completed", "News Analyst": "in_progress" });
    expect(selected()).toBe("News Analyst");
    expect(container.querySelector('aside[aria-label="Selected role"] h3')?.textContent).toBe("News Analyst");
    await click("Select market in 3D");
    expect(selected()).toBe("Market Analyst"); expect(follow().getAttribute("aria-pressed")).toBe("false");
    await render({ "Market Analyst": "completed", "News Analyst": "completed", Trader: "in_progress" });
    expect(selected()).toBe("Market Analyst");
    await click("Follow progress");
    expect(selected()).toBe("Trader");
    await click("Follow progress");
    await render({ "Market Analyst": "completed", Trader: "completed", "Portfolio Manager": "in_progress" });
    expect(selected()).toBe("Trader");
  });

  it("pins a role while its research drawer is being read", async () => {
    await render({ "Market Analyst": "in_progress", "News Analyst": "pending" });
    await click("View research and progress");
    expect(follow().getAttribute("aria-pressed")).toBe("false");
    await render({ "Market Analyst": "completed", "News Analyst": "in_progress" });
    expect(container.querySelector('[role="dialog"]')?.textContent).toBe("Market Analyst");
    expect(selected()).toBe("Market Analyst");
  });
});
