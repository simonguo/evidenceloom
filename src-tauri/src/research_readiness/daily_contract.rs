//! Application declarations for exact SH/SZ daily endpoints, not provider clocks.
use super::{ensure, string, Result, ERROR};
use regex::Regex;
use serde_json::{Map, Value};
use std::sync::OnceLock;

pub(super) const POLICY: &str = "sh-sz-adapter-daily-integrity-v2";
pub(super) const COMPLETION: &str = "adapter_local_and_utc_dates_elapsed_midnight_daily_label";

pub(super) fn validate(quality: &Value, source: &Value, rows: &[Map<String, Value>]) -> Result<()> {
    let contract = rows[0].get("DailySessionContract").ok_or(ERROR)?;
    let (provider, url) = match string(contract)? {
        "tencent-sh-sz-daily-v1" => (
            "tencent",
            "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get",
        ),
        "eastmoney-sh-sz-daily-v1" => (
            "eastmoney",
            "https://push2his.eastmoney.com/api/qt/stock/kline/get",
        ),
        _ => return Err(ERROR.into()),
    };
    static SYMBOL: OnceLock<Regex> = OnceLock::new();
    let pattern = SYMBOL.get_or_init(|| {
        Regex::new(r"^(?:[0-9]{6}(?:\.(?:SS|SH|SZ))?|(?:SH|SZ)[0-9]{6})$")
            .expect("fixed SH/SZ symbol")
    });
    ensure(
        quality["provider"] == provider
            && source["url"] == url
            && pattern.is_match(&string(&quality["symbol"])?.to_uppercase()),
    )?;
    ensure(quality["price_basis"]["status"] == "observed")?;
    for row in rows {
        let basis = row.get("PriceBasis").ok_or(ERROR)?;
        let stamp = string(&row["SourceTimestamp"])?;
        ensure(
            row.get("DailySessionContract") == Some(contract)
                && row["TimezoneOrigin"] == "adapter_contract"
                && row["SourceTimezone"] == "Asia/Shanghai"
                && row["SourceUTCOffset"].is_null()
                && stamp.len() == 19
                && stamp.ends_with("T00:00:00")
                && (basis == "forward_adjusted_ohlcv"
                    || provider == "tencent" && basis == "unadjusted_ohlcv")
                && *basis == quality["price_basis"]["value"],
        )?;
    }
    Ok(())
}
