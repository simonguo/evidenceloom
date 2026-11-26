const known = new WeakSet<object>();

/** Only immutable JSON data may bypass another serialization pass. */
export function isFrozenJson(value: unknown, visiting = new WeakSet<object>()): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value) && !Object.is(value, -0);
  if (typeof value !== "object" || !Object.isFrozen(value)) return false;
  if (known.has(value)) return true;
  if (visiting.has(value) || "toJSON" in value) return false;
  const array = Array.isArray(value), prototype = Object.getPrototypeOf(value);
  if (prototype !== (array ? Array.prototype : Object.prototype)) return false;
  const fields = Object.getOwnPropertyDescriptors(value), keys = Reflect.ownKeys(fields);
  // JSON ignores array extensions and turns holes/undefined into null. Do not
  // preserve such an object as though it were its serialized representation.
  if (array && (keys.length !== value.length + 1 || !keys.includes("length"))) return false;
  visiting.add(value);
  const valid = keys.every(key => {
    if (array && key === "length") return true;
    if (typeof key !== "string") return false;
    const field = fields[key];
    return field.enumerable && "value" in field
      && (!array || /^(0|[1-9][0-9]*)$/.test(key) && Number(key) < value.length)
      && isFrozenJson(field.value, visiting);
  });
  visiting.delete(value);
  if (valid) known.add(value);
  return valid;
}
