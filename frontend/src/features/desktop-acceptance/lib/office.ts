import type { AnalysisTask, SystemLanguage } from "@/lib/types";
import { taskDetailHref } from "@/components/task-center/utils";
import { requireDriver } from "./api";

type Controls = {
  wait: <T>(read: () => Promise<T | null> | T | null) => Promise<T>;
  navigate: (path: string) => Promise<void>;
  button: (scope: ParentNode, text: string) => HTMLButtonElement;
  setValue: (control: HTMLSelectElement, value: string) => void;
};

/** Private acceptance only: exercise actual office controls without inserting task data. */
export async function inspectOffice(first: AnalysisTask, second: AnalysisTask, language: SystemLanguage, controls: Controls) {
  const { wait, navigate, button, setValue } = controls;
  const zh = language === "zh";
  requireDriver(first.id !== second.id && [first, second].every(task => task.status === "completed"
    && task.agentStatuses["Market Analyst"] === "completed" && Boolean(task.reportSections.market_report)), "report_mismatch");
  await navigate("/office");
  const select = await wait(() => document.querySelector<HTMLSelectElement>("#office-task"));
  async function choose(task: AnalysisTask) {
    setValue(select, task.id);
    await wait(() => select.value === task.id && document.querySelector(`main a[href="${taskDetailHref(task.id)}"]`) ? true : null);
  }
  await choose(first);
  const canvas = await wait(() => document.querySelector<HTMLCanvasElement>("main canvas"));
  await wait(() => {
    const gl = canvas.getContext("webgl2");
    requireDriver(gl && !gl.isContextLost(), "unexpected_state");
    const program = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null;
    requireDriver(gl.getError() === gl.NO_ERROR, "unexpected_state");
    return canvas.width > 0 && canvas.height > 0 && program && gl.getProgramParameter(program, gl.LINK_STATUS) ? true : null;
  });
  const labels = [...document.querySelectorAll<HTMLButtonElement>('main button[aria-label][aria-haspopup="dialog"]')];
  requireDriver(labels.length === 12, "report_mismatch");
  const market = labels.find(label => label.getAttribute("aria-label") === (zh ? "1. 市场分析师 · 已交付" : "1. Market Analyst · Delivered"));
  requireDriver(market && !market.disabled, "report_mismatch");
  market.click();
  const dialog = await wait(() => document.querySelector<HTMLDialogElement>("dialog[open]"));
  await wait(() => dialog.textContent?.includes(first.reportSections.market_report!) ? true : null);
  const close = dialog.querySelector<HTMLButtonElement>(zh ? '[aria-label="关闭角色详情"]' : '[aria-label="Close role details"]');
  requireDriver(close, "control_unavailable"); close.click();
  await wait(() => document.querySelector("dialog[open]") === null ? true : null);
  button(document, zh ? "暂停动画" : "Pause motion").click();
  await choose(second);
  requireDriver(document.querySelector("main canvas") === canvas && canvas.isConnected, "unexpected_state");
  requireDriver(button(document, zh ? "开启动画" : "Enable motion").getAttribute("aria-pressed") === "true", "unexpected_state");
  button(document, zh ? "仅看列表" : "List only").click();
  await wait(() => document.querySelector("main canvas") === null ? true : null);
  await choose(first);
  requireDriver(document.querySelector("main canvas") === null, "unexpected_state");
  button(document, zh ? "显示 3D" : "Show 3D");
  // Keep the selected research and its preserved motion choice intact; leaving the route cleans up.
}
