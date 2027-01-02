import type { Market, Frequency, Plan, Quote, Point } from "./types";
import type { OhlcvBar } from "@/lib/types";

export function marketOf(symbol: string): Market {
  if (/(\.(SS|SZ|BJ)|^\d{6})$/i.test(symbol)) return "Shanghai";
  if (/\.HK$/i.test(symbol)) return "Hong_Kong";
  return /^[A-Z]{1,6}(-[A-Z])?$/i.test(symbol) ? "New_York" : "local";
}

const clocks = new Map<Market, Intl.DateTimeFormat>();
export function dateValid(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function shift(day: string, delta: number) {
  return new Date(Date.parse(day) + delta * 86400000).toISOString().slice(0, 10);
}

// Weekday checkpoints are deliberately distinct from confirmed market sessions.
// A missing bar on a holiday or trading halt never synthesizes a price.
export function marketClock(market: Market, now: Date) {
  let clock = clocks.get(market);
  if (!clock) {
    clock = new Intl.DateTimeFormat("en-US", {
      timeZone: market === "local" ? undefined : market === "New_York" ? "America/New_York" : `Asia/${market}`,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    clocks.set(market, clock);
  }
  const parts = Object.fromEntries(clock.formatToParts(now).map((p) => [p.type, p.value]));
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  const time = market === "Shanghai" ? "15:30" : "16:30";
  let session = `${parts.hour}:${parts.minute}` >= time ? day : shift(day, -1);
  while ([0, 6].includes(new Date(session).getUTCDay())) session = shift(session, -1);
  const weekday = new Date(session).getUTCDay();
  const friday = shift(session, weekday === 5 ? 0 : -2 - weekday);
  return { day, time, session, friday, next: shift(session, weekday === 5 ? 3 : 1), nextFriday: shift(friday, 7) };
}
export function schedule(market: Market, frequency: Frequency, now: Date) {
  const clock = marketClock(market, now);
  const slot = frequency === "changes" ? "" : frequency === "daily" ? clock.session : clock.friday;
  return {
    ...clock,
    slot,
    nextSlot: frequency === "weekly" ? clock.nextFriday : frequency === "daily" ? clock.next : "",
  };
}

export function priceSnapshot(plan: Plan, bars: OhlcvBar[], session: string, now: Date): Quote {
  const old = plan.quote;
  if (old && old.session > session) return old;
  const evaluatedThrough = old?.evaluatedThrough ?? (old?.status === "ok" ? old.session : undefined);
  const checkedAt = now.toISOString();
  const fallback: Quote = {
    points: old?.points ?? [],
    checkedAt,
    session,
    evaluatedThrough,
    status: "unavailable",
    crossed: old?.crossed,
  };
  if (
    !bars.length ||
    bars.some(
      (bar, i) =>
        !dateValid(bar.time) ||
        bar.time > session ||
        !(bar.close > 0) ||
        !Number.isFinite(bar.close) ||
        (i > 0 && bar.time <= bars[i - 1].time),
    )
  )
    return fallback;
  const points: Point[] = bars.slice(-60).map((b) => ({ date: b.time, price: b.close }));
  const last = points.at(-1)!;
  const prior = old?.points.at(-1);
  if (prior && prior.date > last.date) return fallback;
  const status = last.date === session ? "ok" : "delayed";
  let crossed = old?.crossed;
  const level = plan.level;
  // Compare consecutive reported closes from a single download, never different adjustment bases.
  if (level !== null && status === "ok") {
    // A delayed response may include a previously unseen crossing. Only advance this
    // cursor after the requested close arrives, even across multiple failed checks.
    const from = evaluatedThrough && evaluatedThrough > plan.ruleStart ? evaluatedThrough : plan.ruleStart;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      if (b.date <= from) continue;
      if (plan.direction === "above" ? a.price < level && b.price >= level : a.price > level && b.price <= level)
        crossed = b;
    }
  }
  return {
    points,
    checkedAt,
    session,
    status,
    crossed,
    evaluatedThrough: status === "ok" ? session : evaluatedThrough,
  };
}
