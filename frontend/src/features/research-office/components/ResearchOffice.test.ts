import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalysisTask } from "@/lib/types";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { ResearchOffice } from "./ResearchOffice";

vi.mock("next/dynamic", () => ({ default: () => ({ selected, paused, onSelect }: { selected: string; paused: boolean; onSelect: (agent: string) => void }) =>
  createElement("button", { "data-scene-selected": selected, "data-scene-paused": paused, onClick: () => onSelect("Market Analyst") }, "Select market in 3D") }));
vi.mock("@/components/task-center/components/StatusPill", () => ({ StatusPill: () => null }));
vi.mock("@/components/task-center/components/AgentProcessDrawer", () => ({ AgentProcessDrawer: ({ agent, onClose }: { agent: string; onClose: () => void }) =>
  createElement("div", { role: "dialog", "aria-label": agent }, agent, createElement("button", { onClick: onClose }, "Close role details")) }));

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
    expect(container.querySelector('[role="dialog"]')?.getAttribute("aria-label")).toBe("Market Analyst");
    await click("Close role details");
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
    expect(container.querySelector('[role="dialog"]')?.getAttribute("aria-label")).toBe("Market Analyst");
    expect(selected()).toBe("Market Analyst");
  });

  it("opens research directly from a workstation or list and preserves the user's motion choice", async () => {
    const paused = () => container.querySelector("[data-scene-paused]")?.getAttribute("data-scene-paused");
    await render({ "Market Analyst": "in_progress", "News Analyst": "pending" });
    expect(paused()).toBe("false");
    await click("Select market in 3D");
    expect(container.querySelector('[role="dialog"]')?.getAttribute("aria-label")).toBe("Market Analyst");
    expect(paused()).toBe("true");
    await render({ "Market Analyst": "completed", "News Analyst": "in_progress" });
    expect(selected()).toBe("Market Analyst"); expect(paused()).toBe("true");
    await click("Close role details");
    expect(paused()).toBe("false");
    const news = [...container.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]')].find(button => button.textContent?.includes("News Analyst"))!;
    await act(async () => news.click());
    expect(container.querySelector('[role="dialog"]')?.getAttribute("aria-label")).toBe("News Analyst");
    expect(paused()).toBe("true");
    await click("Close role details"); await click("Pause motion");
    await click("Select market in 3D"); await click("Close role details");
    expect(paused()).toBe("true");
    await click("Enable motion"); expect(paused()).toBe("false");
  });
});
