import { createTranslator } from "@/lib/i18n";
import { useTaskCenter } from "../context";

export function TickerFormatGuide() {
  const { settings } = useTaskCenter();
  const t = createTranslator(settings.systemLanguage);
  const examples = [
    t("tickerUsExample"),
    t("tickerCnExample"),
    t("tickerHkExample"),
    t("tickerOtherExample"),
    t("tickerCryptoExample"),
  ];

  return (
    <details className="rounded-lg border border-white/10 bg-white/[0.02] p-4 md:col-span-2">
      <summary className="cursor-pointer text-sm font-medium text-zinc-200">{t("tickerFormatTitle")} · Yahoo Finance</summary>
      <p className="mt-2 text-sm leading-6 text-zinc-400">{t("tickerFormatHint")}</p>
      <div className="mt-4 grid gap-2 md:grid-cols-2">
        {examples.map((example) => (
          <div key={example} className="rounded-lg border border-zinc-900 bg-black/40 px-3 py-2 text-sm leading-6 text-zinc-400">
            {example}
          </div>
        ))}
      </div>
    </details>
  );
}
