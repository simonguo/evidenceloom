import { describe, expect, it, vi } from "vitest";
import { parsePayload } from "@/features/memory/lib/guards";
import { payloadCheck, withPayloadChecks } from "./payload-checks";

describe("saved payload verification", () => {
  const padding = "x".repeat(512);

  it("reuses only identical validated text with the same check and releases it on failure", async () => {
    const validate = vi.fn((text: string) => { if (text.endsWith("!")) throw new Error("invalid"); });
    const first = payloadCheck(validate, () => {});
    const second = payloadCheck(validate, () => {});
    await expect(withPayloadChecks(async () => {
      first(padding);
      first(padding);
      second(padding);
      first(padding + "y");
      expect(validate).toHaveBeenCalledTimes(3);
      expect(() => first(padding + "!")).toThrow("invalid");
      first(padding + "!");
    })).rejects.toThrow("invalid");
    first(padding);
    expect(validate).toHaveBeenCalledTimes(6);
  });

  it("preserves separate objects and duplicate-key checks for repeated large provider responses", async () => {
    await withPayloadChecks(async () => {
      const input = '{"pad":"' + padding + '","a":[-2.5e+3,true,null,0]}';
      const result = parsePayload(input) as { a: unknown[] };
      result.a.length = 0;
      expect(parsePayload(input)).toEqual({ pad: padding, a: [-2500, true, null, 0] });
      const duplicate = input.slice(0, -1) + ',"\\u0061":2}';
      expect(() => parsePayload(duplicate)).toThrow("malformed");
      expect(() => parsePayload(duplicate)).toThrow("malformed");
      expect(() => parsePayload(input.replace("true", "xtrue"))).toThrow("malformed");
    });
  });
});
