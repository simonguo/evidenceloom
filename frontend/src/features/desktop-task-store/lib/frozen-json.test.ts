import { expect, it } from "vitest";
import { detached } from "./protocol";
import { isFrozenJson } from "./frozen-json";

it("accepts recursively immutable JSON and rejects a merely frozen outer wrapper", () => {
  const value = { nested: [null, true, 0, "source", { price: 100.25 }] };
  expect(isFrozenJson(value)).toBe(false);
  expect(isFrozenJson(Object.freeze(value))).toBe(false);
  const captured = detached(value);
  expect(isFrozenJson(captured)).toBe(true);
  expect(isFrozenJson(captured)).toBe(true);
});

it.each([
  undefined, NaN, Infinity, -0, BigInt(1), () => "not JSON",
  Object.freeze(new Date("2026-01-01T00:00:00Z")),
  Object.freeze(Array(2)), Object.freeze([undefined]),
  Object.freeze(Object.assign(["item"], { extra: true })),
  Object.freeze({ get value() { throw new Error("must not invoke accessors"); } }),
  Object.freeze(Object.defineProperty({}, "toJSON", { value: () => ({ changed: true }) })),
  Object.freeze(Object.create({ toJSON: () => "changed" })),
  Object.freeze(Object.create(null)), Object.freeze(Object.setPrototypeOf([], null)),
  Object.freeze({ [Symbol("hidden")]: "not serialized" }),
  Object.freeze(Object.defineProperty({}, "hidden", { value: "not serialized" })),
])("does not treat representation-changing or non-JSON input as captured data (%#)", value => {
  expect(isFrozenJson(value)).toBe(false);
});

it("rejects frozen cycles while allowing shared noncyclic branches", () => {
  const cycle: { self?: unknown } = {}; cycle.self = cycle; Object.freeze(cycle);
  expect(isFrozenJson(cycle)).toBe(false);
  const leaf = Object.freeze({ value: "shared" });
  expect(isFrozenJson(Object.freeze([leaf, leaf]))).toBe(true);
});
