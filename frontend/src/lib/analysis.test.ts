// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { createEmptyTask, defaultAnalysisForm, defaultTaskDraft } from "./analysis";

afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

it.each([
  ["Asia/Shanghai", "2026-10-07T16:30:00Z", "2026-10-08"],
  ["America/Los_Angeles", "2026-10-08T00:30:00Z", "2026-10-07"],
  ["Pacific/Kiritimati", "2026-12-31T10:30:00Z", "2027-01-01"],
  ["America/New_York", "2026-03-08T06:59:00Z", "2026-03-08"],
  ["America/New_York", "2026-03-08T07:01:00Z", "2026-03-08"],
  ["UTC", "2026-10-08T00:30:00Z", "2026-10-08"],
])("defaults to the host research date in %s at %s", (zone, instant, expected) => {
  vi.stubEnv("TZ", zone); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(instant));
  const draft = defaultTaskDraft();
  expect(draft.analysisDate).toBe(expected);
  expect(defaultAnalysisForm().analysisDate).toBe(expected);
  const task = createEmptyTask(draft, "fictional-calendar-test");
  expect(task.analysisDate).toBe(expected);
  expect(task.createdAt).toBe(new Date(instant).toISOString());
});

it("reads the date for each new draft without rewriting a selected historical date", () => {
  vi.stubEnv("TZ", "Asia/Shanghai"); vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-07T15:59:00Z"));
  const beforeMidnight = defaultTaskDraft();
  vi.setSystemTime(new Date("2026-10-07T16:01:00Z"));
  expect(beforeMidnight.analysisDate).toBe("2026-10-07");
  expect(defaultTaskDraft().analysisDate).toBe("2026-10-08");
  expect(createEmptyTask({ ...beforeMidnight, analysisDate: "2025-01-02" }, "historical-calendar-test").analysisDate).toBe("2025-01-02");
});
