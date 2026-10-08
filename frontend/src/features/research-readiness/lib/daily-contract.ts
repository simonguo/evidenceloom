import { assert } from "./validation-guards";

// These are versioned application interpretations of date-only SH/SZ fields,
// not provider-returned timezone metadata or an exchange-calendar guarantee.
export const dailyContractPolicy = "sh-sz-adapter-daily-integrity-v2";
export const dailyContractCompletion = "adapter_local_and_utc_dates_elapsed_midnight_daily_label";
const contracts = new Map([
  ["tencent-sh-sz-daily-v1", ["tencent", "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get"]],
  ["eastmoney-sh-sz-daily-v1", ["eastmoney", "https://push2his.eastmoney.com/api/qt/stock/kline/get"]],
]);

export function validateDailyContract(provider: string, url: string | null, symbol: string, rows: Record<string, unknown>[]) {
  const contract = rows[0].DailySessionContract;
  const expected = typeof contract === "string" ? contracts.get(contract) : undefined;
  assert(expected && expected[0] === provider && expected[1] === url);
  assert(/^(?:[0-9]{6}(?:\.(?:SS|SH|SZ))?|(?:SH|SZ)[0-9]{6})$/.test(symbol.toUpperCase()));
  const bases = contract === "tencent-sh-sz-daily-v1" ? ["forward_adjusted_ohlcv", "unadjusted_ohlcv"] : ["forward_adjusted_ohlcv"];
  assert(rows.every(row => row.DailySessionContract === contract && row.TimezoneOrigin === "adapter_contract"
    && row.SourceTimezone === "Asia/Shanghai" && row.SourceUTCOffset === null
    && typeof row.SourceTimestamp === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}T00:00:00$/.test(row.SourceTimestamp)
    && bases.includes(String(row.PriceBasis))));
}
