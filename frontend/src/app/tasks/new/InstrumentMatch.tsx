import { ArrowLeft, Check } from "lucide-react";
import type { ResolvedInstrument, ResolvedInstrumentAlternative, SystemLanguage } from "@/lib/types";
import { assetTypeLabel } from "@/components/task-center/utils";

const descriptions = {
  exact_symbol: ["已查到对应代码的名称", "Name found for this exact symbol"],
  provider_search: ["搜索候选，请核对名称与市场", "Search candidate — check the name and market"],
  known_alias: ["常用名称匹配，请核对代码", "Common name match — check the symbol"],
  unverified_symbol: ["未查到名称，可按此代码继续", "Name unavailable; you can continue with this symbol"],
  ai_suggestion: ["AI 建议，请核对代码与名称", "AI suggestion — check the symbol and name"],
};

export function InstrumentMatch({ instrument, language, onSelect, onBack }: {
  instrument: ResolvedInstrument; language: SystemLanguage;
  onSelect: (candidate: ResolvedInstrumentAlternative) => void; onBack: () => void;
}) {
  const zh = language === "zh";
  const description = descriptions[instrument.matchKind as keyof typeof descriptions]?.[zh ? 0 : 1]
    ?? (zh ? "请核对代码、名称与市场" : "Check the symbol, name and market");
  const candidates = [instrument, ...instrument.alternatives].filter((item, index, all) => all.findIndex(other => other.ticker === item.ticker) === index);
  return <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-5">
    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div>
        <div className="text-xs font-medium text-zinc-500">{zh ? "研究标的" : "Research instrument"}</div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold text-white">{instrument.ticker}</h2>
          <span className="rounded-full border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300">{assetTypeLabel(instrument.assetType, language)}</span>
          {instrument.exchange && <span className="rounded-full border border-zinc-800 px-2.5 py-1 text-xs text-zinc-500">{instrument.exchange}</span>}
        </div>
        {instrument.displayName !== instrument.ticker && <p className="mt-2 text-sm text-zinc-300">{instrument.displayName}</p>}
        <p className="mt-2 text-xs leading-5 text-zinc-400">{description}</p>
      </div>
      <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-md border border-zinc-800 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-600 hover:bg-zinc-900"><ArrowLeft className="size-4" />{zh ? "重新搜索" : "Search again"}</button>
    </div>
    {candidates.length > 1 && <div className="mt-5 border-t border-zinc-800 pt-4" role="group" aria-label={zh ? "选择研究标的" : "Choose research instrument"}>
      <p className="mb-3 text-xs text-zinc-500">{zh ? "找到多个结果，请选择要研究的标的" : "Multiple results — choose the instrument to research"}</p>
      <div className="flex flex-wrap gap-2">{candidates.map(candidate => <button type="button" key={candidate.ticker} aria-pressed={candidate.ticker === instrument.ticker} onClick={() => onSelect(candidate)} className="rounded-lg border border-zinc-700 px-3 py-2 text-left text-sm text-zinc-300 hover:border-sky-700 aria-pressed:border-sky-700 aria-pressed:bg-sky-950/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
        <span className="flex items-center gap-2"><span>{candidate.ticker}</span>{candidate.ticker === instrument.ticker && <Check aria-hidden="true" className="size-3.5 text-sky-300" />}</span>
        <span className="mt-1 block text-xs text-zinc-400">{candidate.displayName}{candidate.exchange ? ` · ${candidate.exchange}` : ""}</span>
      </button>)}</div>
    </div>}
  </div>;
}
