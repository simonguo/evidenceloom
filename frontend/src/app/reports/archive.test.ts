import { expect, it } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { reportHref } from "@/components/task-center/utils";
import type { ReportVersion } from "@/lib/types";
import { archiveRows } from "./archive";

const task = createFictionalDemoTask("en");
const version = (n: number, decision: string): ReportVersion => ({
  ...task.reportVersions[0], id: `report:${n}`, versionNumber: n, decision,
  createdAt: `2025-02-${n + 10}T00:00:00Z`,
});

it("lists frozen judgments newest first, independently of the live task or array order", () => {
  const input = [{ ...task, ticker: "CURRENT", decision: "SELL", reportVersions: [version(2, "HOLD"), version(1, "BUY"), version(3, "Hold")] }];
  const snapshot = JSON.stringify(input);
  const rows = archiveRows(input);
  expect(rows.map(row => [row.version.id, row.decision, row.previousDecision])).toEqual([
    ["report:3", "Hold", undefined], ["report:2", "Hold", "Buy"], ["report:1", "Buy", undefined],
  ]);
  expect(rows[0].version.task.ticker).toBe("EVDM.TEST");
  expect(rows[0].inputs).toBe("unknown");
  expect(JSON.stringify(input)).toBe(snapshot);
  expect(reportHref("one&two", "report:1#x")).toBe("/tasks/detail?id=one%26two&version=report%3A1%23x");
});

it("does not infer rating changes across missing versions, instruments, tasks, partial reports or withheld calls", () => {
  const other = { ...version(3, "Sell"), task: { ...task.reportVersions[0].task, ticker: "OTHER" } };
  const rows = archiveRows([
    { ...task, reportVersions: [version(1, "Buy"), other, version(4, "Hold"), version(5, "REVIEW"), version(6, "Sell")] },
    { ...task, id: "two", reportVersions: [version(2, "Hold"), { ...version(3, "Sell"), reportSections: {} }, version(4, "Buy")] },
  ]);
  expect(rows.every(row => !row.previousDecision)).toBe(true);
  expect(rows.filter(row => row.review).map(row => row.decision)).toEqual(["REVIEW", ""]);
});

it("prioritizes invalid evidence for review even with a recorded rating", () => {
  const report = { ...version(1, "Hold"), readinessValidation: { status: "invalid", reason: "malformed" } as const };
  expect(archiveRows([{ ...task, reportVersions: [report] }])[0]).toMatchObject({ inputs: "invalid", review: true, decision: "Hold" });
});
