import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { AgentProcessDrawer } from "./AgentProcessDrawer";
import { installNativeDialogDouble } from "../test-support/native-dialog";

vi.mock("next/dynamic", () => ({ default: () => ({ content }: { content: string }) => createElement("p", null, content) }));

describe("role research modal lifecycle", () => {
  let container: HTMLDivElement, root: Root, native: ReturnType<typeof installNativeDialogDouble>;
  const task = { ...createFictionalDemoTask("en"), reportSections: { market_report: "Saved market research", news_report: "Saved news research" } };
  function Harness({ agent = "Market Analyst" }: { agent?: string }) {
    const [open, setOpen] = useState(false);
    return createElement("div", null, createElement("button", { onClick: () => setOpen(true) }, "Read role research"),
      open && createElement(AgentProcessDrawer, { task, taskStatus: "completed", agent, language: "en", activeReports: Object.entries(task.reportSections), onSelectAgent: vi.fn(), onClose: () => setOpen(false) }));
  }
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    native = installNativeDialogDouble();
    container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
    document.body.style.overflow = "auto";
  });
  afterEach(async () => {
    await act(async () => root.unmount()); container.remove(); document.body.style.overflow = "";
    native.restore(); vi.unstubAllGlobals();
  });
  async function open() {
    await act(async () => root.render(createElement(Harness)));
    const trigger = container.querySelector("button")!;
    await act(async () => { trigger.focus(); trigger.click(); });
    return trigger;
  }
  it("opens one named modal, retains focus on content updates, and restores the opener after Escape", async () => {
    const trigger = await open();
    const dialog = document.querySelector("dialog")!;
    expect(dialog.open).toBe(true); expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)?.textContent).toBe("Market Analyst");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Close role details");
    expect(document.body.style.overflow).toBe("hidden");
    const news = [...dialog.querySelectorAll("button")].find(button => button.textContent?.includes("News"))!;
    news.focus();
    await act(async () => root.render(createElement(Harness, { agent: "News Analyst" })));
    expect(native.show).toHaveBeenCalledTimes(1); expect(document.activeElement).toBe(news);
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)?.textContent).toBe("News Analyst");
    expect(news.getAttribute("aria-pressed")).toBe("true");
    const cancel = new Event("cancel", { cancelable: true });
    await act(async () => dialog.dispatchEvent(cancel));
    expect(cancel.defaultPrevented).toBe(true);
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger); expect(document.body.style.overflow).toBe("auto");
  });
  it("keeps content clicks inside the modal and closes only when the backdrop is clicked", async () => {
    const trigger = await open();
    const dialog = document.querySelector("dialog")!;
    await act(async () => dialog.querySelector("article")!.click());
    expect(dialog.open).toBe(true);
    await act(async () => dialog.click());
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
  it("cycles Tab at the visible control boundaries", async () => {
    await open();
    const dialog = document.querySelector("dialog")!;
    const buttons = [...dialog.querySelectorAll("button")];
    for (const button of buttons) vi.spyOn(button, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    const first = buttons[0], last = buttons[buttons.length - 1];
    first.focus();
    const backward = new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true });
    first.dispatchEvent(backward);
    expect(backward.defaultPrevented).toBe(true); expect(document.activeElement).toBe(last);
    const forward = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    last.dispatchEvent(forward);
    expect(forward.defaultPrevented).toBe(true); expect(document.activeElement).toBe(first);
  });
});
