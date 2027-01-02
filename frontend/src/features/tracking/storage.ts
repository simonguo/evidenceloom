import { isTauriRuntime } from "@/lib/runtime";
import { dateValid } from "./calendar";
import { emptyBook, weightOf } from "./model";
import { trackingKey, decisions, frequencies, markets, type Book, type Plan, type Entry, type Point } from "./types";

export type RecordSnapshot = { revision: string; book: Book };
const text = (s: unknown): s is string => typeof s === "string";
const amount = (n: unknown) => n === null || (typeof n === "number" && n > 0 && n <= 100);
const point = (v: Point) => dateValid(v.date) && Number.isFinite(v.price) && v.price > 0;
function common(v: Plan | Entry) {
  return (
    v &&
    [v.id, v.taskId, v.ticker].every((x) => text(x) && x.length) &&
    typeof v.demo === "boolean" &&
    typeof v.held === "boolean" &&
    amount(v.weight) &&
    (v.held || v.weight === null)
  );
}
function validPlan(v: Plan) {
  const q = v.quote;
  return (
    common(v) &&
    [v.name, v.sector, v.note, v.baseline, v.seenVersion, v.seenSession].every(text) &&
    v.baseline &&
    dateValid(v.ruleStart) &&
    (!v.seenSession || dateValid(v.seenSession)) &&
    (v.seenIssue === undefined || text(v.seenIssue)) &&
    markets.includes(v.market) &&
    frequencies.includes(v.frequency) &&
    typeof v.paused === "boolean" &&
    typeof v.quotes === "boolean" &&
    (!v.demo || !v.quotes) &&
    ["above", "below"].includes(v.direction) &&
    (v.level === null || (v.quotes && v.level > 0 && Number.isFinite(v.level))) &&
    (q === undefined ||
      (v.quotes &&
        dateValid(q.session) &&
        text(q.checkedAt) &&
        Number.isFinite(Date.parse(q.checkedAt)) &&
        ["ok", "unavailable", "delayed"].includes(q.status) &&
        Array.isArray(q.points) &&
        q.points.length <= 60 &&
        q.points.every((p, i) => point(p) && p.date <= q.session && (!i || q.points[i - 1].date < p.date)) &&
        (q.evaluatedThrough === undefined || (dateValid(q.evaluatedThrough) && q.evaluatedThrough <= q.session)) &&
        (q.status !== "ok" || q.points.at(-1)?.date === q.session) &&
        (!q.crossed || (v.level !== null && point(q.crossed) && q.crossed.date <= q.session))))
  );
}
function validEntry(v: Entry) {
  return (
    common(v) &&
    [v.version, v.asOf, v.rating, v.reason, v.created, v.due].every(text) &&
    dateValid(v.created) &&
    (!v.due || dateValid(v.due)) &&
    decisions.includes(v.intent) &&
    (v.review === undefined ||
      (dateValid(v.review.date) && [v.review.note, v.review.version, v.review.rating].every(text)))
  );
}
export function decode(data: string | null): Book {
  if (data === null) return emptyBook();
  const book: Book = JSON.parse(data);
  if (
    book.version !== 1 ||
    !Array.isArray(book.plans) ||
    !book.plans.every(validPlan) ||
    !Array.isArray(book.entries) ||
    !book.entries.every(validEntry) ||
    !amount(book.limit) ||
    new Set(book.plans.map((p) => p.id)).size !== book.plans.length ||
    new Set(book.plans.map((p) => [p.demo, p.ticker].join("/"))).size !== book.plans.length ||
    new Set(book.entries.map((e) => e.id)).size !== book.entries.length ||
    weightOf(book.plans.filter((p) => !p.demo)) > 100
  )
    throw Error("Invalid tracking record");
  return book;
}
export async function loadBook(): Promise<RecordSnapshot> {
  if (isTauriRuntime()) {
    const { invoke } = await import("@tauri-apps/api/core");
    const snapshot = await invoke<{ revision: string; data: string | null }>("load_tracking");
    return { revision: snapshot.revision, book: decode(snapshot.data) };
  }
  const raw = localStorage.getItem(trackingKey);
  return { revision: raw || "", book: decode(raw) };
}
export async function writeBook(revision: string, book: Book) {
  const data = JSON.stringify(book);
  decode(data);
  if (isTauriRuntime()) {
    const { invoke } = await import("@tauri-apps/api/core");
    return invoke<string>("save_tracking", { revision, data });
  }
  if ((localStorage.getItem(trackingKey) || "") !== revision) throw Error("Tracking changed in another window");
  localStorage.setItem(trackingKey, data);
  return data;
}
