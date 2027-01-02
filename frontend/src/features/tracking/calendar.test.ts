import { afterEach, describe, expect, it } from "vitest";
import { createFictionalDemoTask } from "@/features/report-export/fixtures/fictional-demo";
import { createPlan, revisePlan, emptyBook, upsert } from "./model";
import { marketOf, priceSnapshot, schedule } from "./calendar";
import { decode, loadBook, writeBook } from "./storage";
import { trackingKey } from "./types";

const now = new Date("2025-02-14T08:00Z");
const bar = (time: string, close: number) => ({ time, close, open: close, high: close, low: close, volume: 1 });
function setup() {
  const task = createFictionalDemoTask("en");
  task.origin = "analysis";
  const plan = createPlan({ task, version: task.reportVersions[0] }, now);
  return revisePlan(plan, { ...plan, market: "Shanghai", quotes: true, level: 50 }, now);
}

describe("weekday checkpoints", () => {
  it("selects a suggested market and uses its own weekday cutoff", () => {
    expect(["000000.SZ", "600000.SS", "123456", "0000.HK", "TEST", "FICTION.TEST"].map(marketOf)).toEqual([
      "Shanghai",
      "Shanghai",
      "Shanghai",
      "Hong_Kong",
      "New_York",
      "local",
    ]);
    expect(schedule("Shanghai", "daily", new Date("2025-02-17T07:29Z"))).toMatchObject({
      slot: "2025-02-14",
      nextSlot: "2025-02-17",
    });
    expect(schedule("Shanghai", "daily", new Date("2025-02-17T07:30Z"))).toMatchObject({
      slot: "2025-02-17",
      nextSlot: "2025-02-18",
    });
    expect(schedule("Hong_Kong", "weekly", now).slot).toBe("2025-02-07");
    expect(schedule("Shanghai", "weekly", now).slot).toBe("2025-02-14");
    expect(schedule("Shanghai", "weekly", new Date("2025-02-16T04:00Z"))).toMatchObject({
      slot: "2025-02-14",
      nextSlot: "2025-02-21",
    });
    expect(schedule("local", "changes", now)).toMatchObject({ slot: "", nextSlot: "" });
  });

  it("observes New York daylight saving changes", () => {
    expect(schedule("New_York", "daily", new Date("2025-03-07T20:30Z")).slot).toBe("2025-03-06");
    expect(schedule("New_York", "daily", new Date("2025-03-10T20:30Z")).slot).toBe("2025-03-10");
  });
});

describe("closing price observations", () => {
  const friday = bar("2025-02-14", 49);
  const monday = bar("2025-02-17", 50);
  const tuesday = bar("2025-02-18", 51);

  it("requires a new crossing after the rule is enabled and deduplicates reads", () => {
    const plan = setup();
    expect(
      priceSnapshot(plan, [bar("2025-02-13", 48), { ...friday, close: 52 }], friday.time, now).crossed,
    ).toBeUndefined();
    const quote = priceSnapshot(plan, [friday, monday], monday.time, now);
    expect(quote.crossed).toEqual({ date: monday.time, price: 50 });
    plan.quote = { ...quote, crossed: undefined };
    expect(priceSnapshot(plan, [friday, monday, tuesday], tuesday.time, now).crossed).toBeUndefined();
    expect(
      priceSnapshot({ ...plan, direction: "below" }, [tuesday, bar("2025-02-19", 48)], "2025-02-19", now).crossed
        ?.price,
    ).toBe(48);
  });

  it("retains a last good close through invalid data and a clock rollback", () => {
    const plan = setup();
    plan.quote = priceSnapshot(plan, [friday, monday], monday.time, now);
    for (const data of [
      [],
      [tuesday],
      [monday, monday],
      [monday, friday],
      [bar(monday.time, NaN)],
      [bar(monday.time, 0)],
      [bar("2024-02-30", 30)],
    ]) {
      expect(priceSnapshot(plan, data, monday.time, now)).toMatchObject({
        status: "unavailable",
        points: plan.quote.points,
        crossed: plan.quote.crossed,
      });
    }
    expect(priceSnapshot(plan, [], friday.time, now)).toEqual(plan.quote);
    expect(revisePlan(plan, { ...plan, level: 51 }, now).quote?.crossed).toBeUndefined();
    expect(revisePlan(plan, { ...plan, quotes: false }, now).quote).toBeUndefined();
  });

  it("catches a prior crossing when a delayed series finally arrives", () => {
    const plan = setup();
    plan.quote = priceSnapshot(plan, [friday], friday.time, now);
    plan.quote = priceSnapshot(plan, [friday, monday], tuesday.time, now);
    expect(plan.quote.status).toBe("delayed");
    expect(plan.quote.crossed).toBeUndefined();
    plan.quote = priceSnapshot(plan, [], tuesday.time, now);
    expect(priceSnapshot(plan, [friday, monday, tuesday], tuesday.time, now).crossed?.date).toBe(monday.time);
  });
});

describe("local tracking storage", () => {
  afterEach(() => localStorage.removeItem(trackingKey));
  it("rejects malformed values instead of resetting the book", () => {
    const plan = setup();
    expect(decode(null)).toEqual(emptyBook());
    for (const invalid of [
      { ...plan, market: "Mars" },
      { ...plan, weight: -1 },
      { ...plan, demo: true },
      { ...plan, ruleStart: "2025-02-29" },
      { ...plan, quote: { status: "ok", session: "2025-02-14", checkedAt: now.toISOString(), points: [] } },
    ]) {
      expect(() => decode(JSON.stringify({ ...emptyBook(), plans: [invalid] }))).toThrow();
    }
    expect(() => decode(JSON.stringify({ ...emptyBook(), plans: [plan, plan] }))).toThrow();
  });
  it("cannot silently overwrite a newer local revision or restore cleared records", async () => {
    const initial = await loadBook();
    const book = upsert(initial.book, setup());
    const revision = await writeBook(initial.revision, book);
    expect((await loadBook()).book).toEqual(book);
    await expect(writeBook(initial.revision, emptyBook())).rejects.toThrow();
    localStorage.removeItem(trackingKey);
    await expect(writeBook(revision, book)).rejects.toThrow();
    expect((await loadBook()).book.plans).toEqual([]);
  });
});
