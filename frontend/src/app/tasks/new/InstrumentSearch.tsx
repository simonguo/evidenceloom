import { ArrowUpRight, FileText, Loader2, Search } from "lucide-react";
import { useRef, type FormEvent } from "react";
import { ErrorList } from "@/components/task-center/components/ErrorList";
import { createTranslator } from "@/lib/i18n";
import type { SystemLanguage } from "@/lib/types";

type Props = {
  language: SystemLanguage;
  query: string;
  resolving: boolean;
  submitting: boolean;
  demoDisabled: boolean;
  errors: string[];
  setQuery: (value: string) => void;
  onSearch: (event: FormEvent) => void;
  onDemo: () => void;
};

export function InstrumentSearch({ language, query, resolving, submitting, demoDisabled, errors, setQuery, onSearch, onDemo }: Props) {
  const t = createTranslator(language);
  const zh = language === "zh";
  const input = useRef<HTMLInputElement>(null);
  const disabled = resolving || submitting;
  return <section className="mx-auto max-w-4xl pt-2 sm:pt-8">
    <div className="surface overflow-hidden">
      <div className="office-banner px-5 py-9 sm:px-9 sm:py-12">
        <h1 className="max-w-md text-2xl font-semibold tracking-tight text-white sm:text-3xl">{t("instrumentSearchTitle")}</h1>
        <p className="mt-3 max-w-sm text-balance text-sm leading-6 text-zinc-300">{t("instrumentSearchHint")}</p>
      </div>
      <div className="p-5 sm:p-9">
        <form onSubmit={onSearch}>
          <label htmlFor="instrument-query" className="field-label">{t("instrumentQuery")}</label>
          <div className="mt-2.5 flex items-center gap-1 rounded-xl border border-white/15 bg-[#0c0e11] p-1.5 focus-within:border-gold/70 focus-within:ring-2 focus-within:ring-gold/10">
            <Search aria-hidden="true" className="ml-3 hidden size-5 text-zinc-400 sm:block" />
            <input ref={input} id="instrument-query" autoFocus disabled={disabled} value={query}
              onChange={event => setQuery(event.target.value)} placeholder={t("instrumentSearchPlaceholder")}
              className="h-12 min-w-0 flex-1 bg-transparent px-3 text-[15px] text-white placeholder:text-zinc-500 focus-visible:outline-none disabled:cursor-wait" />
            <button type="submit" disabled={disabled} aria-label={resolving ? t("resolvingInstrument") : zh ? "搜索标的" : "Find instrument"} className="vercel-button h-12 sm:px-6">
              {resolving ? <Loader2 className="size-4 animate-spin" /> : <>GO<ArrowUpRight className="size-4" /></>}
            </button>
          </div>
        </form>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="mr-1 text-zinc-400">{zh ? "代码示例" : "Examples"}</span>
          {["AAPL", "600519.SS", "0700.HK", "SPY", "BTC-USD"].map(symbol => (
            <button key={symbol} type="button" disabled={disabled} onClick={() => { setQuery(symbol); input.current?.focus(); }}
              className="rounded-md border border-white/10 bg-white/[0.035] px-2.5 py-1.5 text-zinc-300 hover:border-gold/40 hover:text-gold">{symbol}</button>
          ))}
        </div>
        {!!errors.length && <div className="mt-4"><ErrorList errors={errors} /></div>}
        <button type="button" onClick={onDemo} disabled={disabled || demoDisabled} className="group mt-7 flex w-full items-center gap-3 border-t border-white/10 pt-6 text-left disabled:opacity-50">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-gold/10 text-gold"><FileText className="size-5" /></span>
          <span className="flex-1">
            <span className="text-sm font-medium group-hover:text-gold">{t("loadFictionalDemo")}</span>
            <span className="mt-1 block text-[13px] leading-5 text-zinc-400">{t("fictionalDemoHint")}</span>
          </span>
          <ArrowUpRight className="size-4 text-zinc-400 group-hover:text-gold" />
        </button>
      </div>
    </div>
  </section>;
}
