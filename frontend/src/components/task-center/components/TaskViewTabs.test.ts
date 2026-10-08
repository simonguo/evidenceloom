import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TaskViewTabs } from "./TaskViewTabs";

const items = [{ key: "decision", label: "Decision" }, { key: "history", label: "History" }, { key: "chart", label: "Chart" }];

describe("manual report view tabs", () => {
  let element: HTMLDivElement, root: Root;
  const changed = vi.fn();
  function Harness() {
    const [value, setValue] = useState("decision");
    return createElement(TaskViewTabs, { items, value, label: "Research views", onChange: next => { changed(next); setValue(next); }, children: createElement("p", null, `${value} content`) });
  }
  const tabs = () => [...element.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const key = async (key: string, options: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...options });
    await act(async () => document.activeElement!.dispatchEvent(event));
    return event;
  };
  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); changed.mockClear();
    element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element);
    await act(async () => root.render(createElement(Harness)));
    await act(async () => tabs()[0].focus());
  });
  afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.unstubAllGlobals(); });

  it("links every tab to a named panel but mounts only selected content", () => {
    expect(element.querySelector('[role="tablist"]')?.getAttribute("aria-label")).toBe("Research views");
    tabs().forEach((tab, index) => {
      const panel = document.getElementById(tab.getAttribute("aria-controls")!)!;
      expect(panel.getAttribute("role")).toBe("tabpanel");
      expect(panel.getAttribute("aria-labelledby")).toBe(tab.id);
      expect(panel.hidden).toBe(index !== 0);
      expect(panel.textContent).toBe(index === 0 ? "decision content" : "");
      expect(tab.getAttribute("aria-selected")).toBe(String(index === 0));
    });
  });

  it("wraps arrow focus and supports Home/End without switching or mounting content", async () => {
    await key("ArrowLeft"); expect(document.activeElement).toBe(tabs()[2]);
    await key("ArrowRight"); expect(document.activeElement).toBe(tabs()[0]);
    await key("End"); expect(document.activeElement).toBe(tabs()[2]);
    await key("Home"); expect(document.activeElement).toBe(tabs()[0]);
    await key("ArrowRight"); expect(document.activeElement).toBe(tabs()[1]);
    expect(tabs().map(tab => tab.tabIndex)).toEqual([-1, 0, -1]);
    expect(changed).not.toHaveBeenCalled();
    expect(element.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toBe("decision content");
    expect((await key("ArrowDown")).defaultPrevented).toBe(false);
    expect((await key("ArrowRight", { ctrlKey: true })).defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(tabs()[1]);
  });

  it("activates with Enter and Space, ignores repeats, and restores the selected tab stop after leaving", async () => {
    await key("ArrowRight"); await key("Enter"); await key("Enter", { repeat: true });
    expect(changed.mock.calls).toEqual([["history"]]);
    expect(element.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toBe("history content");
    await key("ArrowRight"); await key(" "); await key(" ", { repeat: true });
    expect(changed.mock.calls).toEqual([["history"], ["chart"]]);
    await key("ArrowLeft");
    const panel = element.querySelector<HTMLElement>('[role="tabpanel"]:not([hidden])')!;
    await act(async () => panel.focus());
    expect(document.activeElement).toBe(panel);
    expect(tabs().map(tab => tab.tabIndex)).toEqual([-1, -1, 0]);
  });

  it("updates the selected tab stop when an external action removes the technical view", async () => {
    const render = (value: string, withDetails: boolean) => root.render(createElement(TaskViewTabs, {
      items: withDetails ? [...items, { key: "details", label: "Technical details" }] : items,
      value, label: "Research views", onChange: changed, children: value,
    }));
    await act(async () => render("details", true));
    await act(async () => tabs()[3].focus());
    await act(async () => render("decision", false));
    expect(tabs()).toHaveLength(3);
    expect(tabs().map(tab => tab.tabIndex)).toEqual([0, -1, -1]);
    expect(element.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toBe("decision");
  });
});
