import { webcrypto } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import type { EvidenceBundle } from "@/features/evidence/types";
import fixtures from "../../../../../tests/fixtures/research_readiness_daily_v2.json";
import { validateMarketObservations } from "./market-inputs";
import { verifyResearchReadiness } from "./validation";

beforeEach(() => vi.stubGlobal("crypto", webcrypto));

it.each(Object.entries(fixtures))("replays Python's actual %s adapter receipt with original opaque payloads", async (_, fixture) => {
  const before = JSON.stringify(fixture);
  await expect(verifyResearchReadiness(fixture.assessment, fixture.evidence)).resolves.toEqual(fixture.assessment);
  expect(JSON.stringify(fixture)).toBe(before);
});

it.each(["url", "symbol", "provider", "contract", "origin", "zone", "offset", "intraday", "basis", "v1"])("rejects mismatched daily adapter %s", (mode) => {
  const evidence = structuredClone(fixtures.tencent.evidence) as EvidenceBundle;
  const record = evidence.records[0];
  const quality = Object.values(evidence.artifacts).filter(artifact => artifact.kind === "normalized_data")
    .map(artifact => JSON.parse(artifact.payload)).find(value => value.kind === "market_verification_quality");
  const fields: Record<string, [string, string]> = {
    contract: ["DailySessionContract", "unknown"], origin: ["TimezoneOrigin", "provider_metadata"],
    zone: ["SourceTimezone", "UTC"], offset: ["SourceUTCOffset", "+08:00"],
    intraday: ["SourceTimestamp", "2026-01-08T09:00:00"], basis: ["PriceBasis", "unknown"],
  };
  for (const source of record.sources.filter(source => source.provider === "tencent")) {
    if (mode === "url") source.url = "https://example.com/unrelated";
    const artifact = evidence.artifacts[source.data_sha256!], table = JSON.parse(artifact.payload);
    if (table.columns?.includes("DailySessionContract") && fields[mode]) {
      const [field, value] = fields[mode]; table.rows[0][table.columns.indexOf(field)] = value;
      artifact.payload = JSON.stringify(table);
    }
  }
  if (mode === "symbol") quality.symbol = "SPY";
  if (mode === "provider") quality.provider = "eastmoney";
  if (mode === "v1") quality.schema_version = 1;
  expect(() => validateMarketObservations(quality, record, evidence)).toThrow();
});
