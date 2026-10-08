import { afterEach, expect, it, vi } from "vitest";
import { createEmptyTask, defaultTaskDraft } from "@/lib/analysis";
import { buildTaskIndex } from "./task-index";

const task = (id: string, updatedAt: string) => ({ ...createEmptyTask(defaultTaskDraft(), id), updatedAt });
afterEach(() => vi.restoreAllMocks());

it("matches existing date ordering, preserves input and task identities, and parses each timestamp once", () => {
  const input = Object.freeze([
    task("offset", "2026-10-08T15:00:00+08:00"), task("utc", "2026-10-08T07:00:00Z"),
    task("later", "2026-10-08T08:00:00Z"), task("bad", "unknown"), task("old", "2025-01-01T00:00:00Z"),
  ].map(value => Object.freeze(value)));
  const expected = [...input].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const parse = vi.spyOn(Date, "parse");
  const result = buildTaskIndex(input);
  expect(result.sortedTasks).toEqual(expected);
  expect(parse).toHaveBeenCalledTimes(input.length);
  expect(result.sortedTasks.indexOf(input[0])).toBeLessThan(result.sortedTasks.indexOf(input[1]));
  for (const original of input) expect(result.byId.get(original.id)).toBe(original);
  expect(result.byId.get("missing")).toBeUndefined();
  expect(result.sortedTasks).not.toBe(input);
});

it("preserves first-match lookup for duplicate IDs independently of recency sorting", () => {
  const first = task("duplicate", "2025-01-01"), newer = task("duplicate", "2026-01-01");
  const result = buildTaskIndex([first, newer]);
  expect(result.byId.get("duplicate")).toBe(first);
  expect(result.sortedTasks).toEqual([newer, first]);
});

it("replaces updated owners and drops deleted tasks without changing the prior snapshot's index", () => {
  const old = task("a", "2025-01-01"), removed = task("b", "2025-01-02");
  const prior = buildTaskIndex([old, removed]);
  const updated = { ...old, updatedAt: "2026-01-01", decision: "REVIEW" };
  const added = task("c", "2025-01-03");
  const next = buildTaskIndex([updated, added]);
  expect(next.byId.get("a")).toBe(updated); expect(next.byId.has("b")).toBe(false);
  expect(next.sortedTasks).toEqual([updated, added]);
  expect(prior.byId.get("a")).toBe(old); expect(prior.byId.get("b")).toBe(removed);
  expect(buildTaskIndex([]).byId.size).toBe(0);
});
