import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import { taskDetailHref } from "@/components/task-center/utils";
import { requireDriver } from "./api";

type Controls = {
  wait: <T>(read: () => Promise<T | null> | T | null) => Promise<T>;
  navigate: (path: string, taskId: string) => Promise<void>;
  button: (scope: ParentNode, text: string) => HTMLButtonElement;
};

/** Private acceptance only: exercise actual office controls without inserting task data. */
export async function inspectOffice(first: AnalysisTask, second: AnalysisTask, language: SystemLanguage, controls: Controls) {
  const { wait, navigate, button } = controls;
  const zh = language === "zh";
  requireDriver(first.id !== second.id && [first, second].every(task => task.status === "completed"
    && task.agentStatuses["Market Analyst"] === "completed" && Boolean(task.reportSections.market_report)), "report_mismatch");

  async function openResearch(task: AnalysisTask) {
    await navigate(taskDetailHref(task.id), task.id);
    const tabs = await wait(() => document.querySelector<HTMLElement>('main [role="tablist"]'));
    const research = button(tabs, zh ? "研究过程" : "Research");
    if (research.getAttribute("aria-selected") !== "true") research.click();
    const panel = await wait(() => {
      const node = document.getElementById(research.getAttribute("aria-controls") ?? "");
      return node && !node.hidden && node.querySelector(zh ? '[aria-label="投资结论"]' : '[aria-label="Investment conclusion"]') ? node : null;
    });
    const canvas = await wait(() => panel.querySelector<HTMLCanvasElement>("canvas"));
    const removedControls = zh ? ["仅看列表", "暂停动画", "跟随进展"] : ["List only", "Pause motion", "Follow progress"];
    requireDriver(![...panel.querySelectorAll("button")].some(control => removedControls.includes(control.textContent?.trim() ?? "")), "unexpected_state");
    await wait(() => {
      const gl = canvas.getContext("webgl2");
      requireDriver(gl && !gl.isContextLost(), "unexpected_state");
      const program = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null;
      requireDriver(gl.getError() === gl.NO_ERROR, "unexpected_state");
      return canvas.width > 0 && canvas.height > 0 && program && gl.getProgramParameter(program, gl.LINK_STATUS) ? true : null;
    });
    const labels = await wait(() => {
      const matches = [...panel.querySelectorAll<HTMLButtonElement>('button[aria-label][aria-haspopup="dialog"]')];
      return matches.length === 12 ? matches : null;
    });
    const market = labels.find(label => label.getAttribute("aria-label") === (zh ? "1. 市场分析师 · 已交付" : "1. Market Analyst · Delivered"));
    requireDriver(market && !market.disabled, "report_mismatch");
    market.click();
    const dialog = await wait(() => document.querySelector<HTMLDialogElement>("dialog[open]"));
    await wait(() => dialog.textContent?.includes(task.reportSections.market_report!) ? true : null);
    const close = dialog.querySelector<HTMLButtonElement>(zh ? '[aria-label="关闭角色详情"]' : '[aria-label="Close role details"]');
    requireDriver(close, "control_unavailable"); close.click();
    await wait(() => document.querySelector("dialog[open]") === null ? true : null);
    return canvas;
  }

  const firstCanvas = await openResearch(first);
  const secondCanvas = await openResearch(second);
  requireDriver(!firstCanvas.isConnected, "unexpected_state");
  requireDriver(secondCanvas.isConnected, "unexpected_state");
}
