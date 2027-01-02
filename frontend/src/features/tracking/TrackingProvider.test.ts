import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import type { AnalysisTask } from "@/lib/types";
import { createPlan, emptyBook } from "./model";
import { TrackingProvider, useTracking } from "./TrackingProvider";
import { ResearchDetail } from "./ResearchDetail";
import { language } from "./labels";
import { taskDetailHref } from "@/components/task-center/utils";
import { TrackingSummary, TrackLink } from "./TrackingLinks";
import type { Book, Plan } from "./types";

const center = vi.hoisted(() => ({
  settings: { systemLanguage: "zh" },
  tasks: [] as AnalysisTask[],
  hydrated: true,
  taskCreationState: "ready",
  getTaskDisplayStatus: (task: AnalysisTask) => task.status,
  push: vi.fn(),
  queueTask: vi.fn(),
  loadOhlcvChartData: vi.fn(),
  book: undefined as Book | undefined,
  save: vi.fn(),
}));
vi.mock("@/components/task-center/components/useModalDialog", () => ({ useModalDialog: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: center.push }) }));
vi.mock("@/components/task-center/context", () => ({ useTaskCenter: () => center }));
vi.mock("@/lib/runtime", () => ({ isTauriRuntime: () => true, getRuntimeAdapter: () => center }));
vi.mock("./storage", () => ({
  loadBook: async () => ({ revision: "before", book: center.book }),
  writeBook: async (revision: string, book: Book) => {
    center.save(revision, book);
    center.book = book;
    return "after";
  },
}));

let root: Root;
let container: HTMLDivElement;
let state: ReturnType<typeof useTracking>;
function Reader() {
  state = useTracking();
  return createElement(
    "div",
    {},
    createElement(TrackingSummary, { zh: true }),
    state.rows[0] &&
      createElement(ResearchDetail, {
        row: state.rows[0],
        t: language(true),
        edit: vi.fn(),
        journal: vi.fn(),
        risk: vi.fn(),
      }),
    createElement(TrackLink, { task: center.tasks[0], version: center.tasks[0].reportVersions[0], zh: true }),
  );
}
async function render(plans: Plan[]) {
  center.book = { ...emptyBook(), plans };
  await act(async () => root.render(createElement(TrackingProvider, { children: createElement(Reader) })));
}
const tick = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2000);
  });
};
function stock(symbol: string) {
  const task = createFictionalDemoTask("zh");
  task.origin = "analysis";
  task.id = symbol;
  task.ticker = symbol;
  const version = task.reportVersions[0];
  version.task.ticker = symbol;
  center.tasks.push(task);
  return createPlan({ task, version }, new Date());
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2025-02-14T08:00Z"));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  center.tasks = [];
  center.loadOhlcvChartData.mockReset().mockResolvedValue([]);
  center.save.mockClear();
  center.queueTask.mockReset();
  center.push.mockClear();
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("links the workspace to the selected report and keeps a shortcut when caught up", async () => {
  const plan = stock("TEST.SS");
  await render([]);
  expect(container.querySelector("a")?.getAttribute("href")).toContain("/tracking?from=TEST.SS&version=");
  await act(async () => {
    await state.save((book) => ({ ...book, plans: [{ ...plan, seenIssue: "review" }] }));
  });
  expect(container.textContent).toContain("暂无待看");
  expect(container.querySelector("section a[href*='plan=']")?.getAttribute("href")).toBe(`/tracking?plan=${plan.id}`);
  expect(container.textContent).toContain("查看跟踪");
  await tick();
  expect(center.loadOhlcvChartData).not.toHaveBeenCalled();
  expect(center.queueTask).not.toHaveBeenCalled();
});

it("serializes opt-in checks, ignores paused, missing and demo rows and stops after a failure", async () => {
  const one = { ...stock("ONE.SS"), quotes: true },
    two = { ...stock("TWO.SS"), quotes: true };
  const paused = { ...stock("THREE.SS"), paused: true, quotes: true };
  const missing = { ...stock("MISSING.SS"), taskId: "deleted", quotes: true };
  const demo = { ...stock("DEMO.SS"), demo: true, quotes: true };
  center.tasks.at(-1)!.origin = "demo";
  let finish!: (value: unknown[]) => void;
  center.loadOhlcvChartData
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockRejectedValueOnce(new Error("offline"));
  await render([one, two, paused, missing, demo]);
  await tick();
  expect(center.loadOhlcvChartData).toHaveBeenCalledTimes(1);
  expect(center.loadOhlcvChartData).toHaveBeenCalledWith("ONE.SS", "2025-02-14", center.settings);
  await act(async () => finish([{ time: "2025-02-14", close: 20 }]));
  await tick();
  await tick();
  expect(center.loadOhlcvChartData).toHaveBeenCalledTimes(2);
  expect(center.book!.plans.slice(0, 2).map((p) => p.quote?.status)).toEqual(["ok", "unavailable"]);
  expect(center.queueTask).not.toHaveBeenCalled();
});

it("discards an in-flight price request after a plan is removed", async () => {
  const plan = { ...stock("ONE.SS"), quotes: true };
  let finish!: (value: unknown[]) => void;
  center.loadOhlcvChartData.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await render([plan]);
  await tick();
  await act(async () => {
    await state.save(() => emptyBook());
  });
  await act(async () => finish([{ time: "2025-02-14", close: 25 }]));
  expect(center.save).toHaveBeenCalledTimes(1);
  expect(state.rows).toEqual([]);
});

it("requires explicit confirmation before sending the linked task to the existing queue", async () => {
  const plan = stock("FICTION.SS");
  await render([plan]);
  const click = async (label: string) => {
    const button = [...container.querySelectorAll("button")].find((el) => el.textContent === label);
    expect(button).toBeDefined();
    await act(async () => button!.click());
  };
  await click("重新分析");
  expect(container.textContent).toContain("工作台队列");
  await click("取消");
  expect(center.queueTask).not.toHaveBeenCalled();
  center.queueTask.mockReturnValueOnce(false).mockReturnValueOnce(true);
  await click("重新分析");
  await click("确认加入队列");
  expect(center.push).not.toHaveBeenCalled();
  await click("重新分析");
  await click("确认加入队列");
  expect(center.queueTask).toHaveBeenLastCalledWith(plan.taskId, center.tasks[0], "latest");
  expect(center.push).toHaveBeenCalledWith(taskDetailHref(plan.taskId));
});
