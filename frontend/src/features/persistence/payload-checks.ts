// A task, its saved versions and several independent reviews can carry the
// same large payload. Only reuse successful checks of identical strings.
// Each validator owns its keys. Never cache parsed objects, hashes or owners.
type Batch = { users: number; remaining: number; checked: Map<symbol, Set<string>> };
let active: Batch | undefined;

export async function withPayloadChecks<T>(work: () => Promise<T>): Promise<T> {
  const batch = active ??= { users: 0, remaining: 16 * 1024 * 1024, checked: new Map() };
  batch.users++;
  try { return await work(); }
  finally { if (--batch.users === 0) active = undefined; }
}

export function payloadCheck<T>(check: (text: string) => T, reuse: (text: string) => T) {
  const key = Symbol();
  return (text: string): T => {
    const batch = active;
    if (!batch || typeof text !== "string" || text.length < 256) return check(text);
    const checked = batch.checked.get(key) ?? new Set<string>();
    if (checked.has(text)) return reuse(text);
    const value = check(text);
    if (text.length <= batch.remaining && checked.size < 4096) {
      batch.remaining -= text.length;
      checked.add(text);
      batch.checked.set(key, checked);
    }
    return value;
  };
}
