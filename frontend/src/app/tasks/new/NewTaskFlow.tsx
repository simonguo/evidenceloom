"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { createTranslator } from "@/lib/i18n";
import { errorMessage } from "@/lib/errors";
import { defaultTaskDraft, detectAssetType, normalizeAnalystsForAssetType } from "@/lib/analysis";
import { getRuntimeAdapter } from "@/lib/runtime";
import type { AnalystKey, AssetType, NewTaskDraft, ResolvedInstrument, ResolvedInstrumentAlternative } from "@/lib/types";
import { useTaskCenter } from "@/components/task-center/context";
import { taskDetailHref } from "@/components/task-center/utils";
import { AnalystSelector } from "@/components/task-center/components/AnalystSelector";
import { ErrorList } from "@/components/task-center/components/ErrorList";
import { TickerFormatGuide } from "@/components/task-center/components/TickerFormatGuide";

import { InstrumentSearch } from "./InstrumentSearch";
import { InstrumentMatch } from "./InstrumentMatch";

type Step = "search" | "resolving" | "configure" | "error";

export function NewTaskFlow() {
  const router = useRouter();
  const { settings, runningTask, queuedTasks, createAndQueueTask, createDemoTask, taskCreationState } = useTaskCenter();
  const t = createTranslator(settings.systemLanguage);
  const [step, setStep] = useState<Step>("search");
  const [query, setQuery] = useState("");
  const [resolved, setResolved] = useState<ResolvedInstrument | null>(null);
  const [draft, setDraft] = useState<NewTaskDraft>(() => defaultTaskDraft());
  const [customLanguage, setCustomLanguage] = useState<string>();
  const outputLanguage = customLanguage ?? (settings.systemLanguage === "en" ? "English" : "中文");
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const waiting = submitting || taskCreationState === "loading" || taskCreationState === "saving";
  const canSubmit = !submitting && taskCreationState === "ready";
  const submitLabel = submitting || taskCreationState === "saving" ? t("taskSaving")
    : taskCreationState === "loading" ? t("workspaceLoading")
    : taskCreationState === "blocked" ? t("taskStorageBlocked")
    : runningTask || queuedTasks.length > 0 ? t("addToQueue") : t("startAnalysis");
  const submittingRef = useRef(false), mountedRef = useRef(true);
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);
  const [tickerEdited, setTickerEdited] = useState(false);
  const assetType = detectAssetType(draft.ticker, draft.assetType);
  const runtime = useMemo(() => getRuntimeAdapter(), []);

  function patchDraft(patch: Partial<NewTaskDraft>, options?: { tickerEdited?: boolean }) {
    setDraft((current) => {
      const next = { ...current, ...patch };
      const assetType = detectAssetType(next.ticker, next.assetType);
      return { ...next, assetType, analysts: normalizeAnalystsForAssetType(next.analysts, assetType) };
    });
    if (options?.tickerEdited) setTickerEdited(true);
  }

  async function resolveQuery(event?: FormEvent) {
    event?.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || step === "resolving") {
      setErrors(trimmed ? [] : [t("instrumentQueryRequired")]);
      return;
    }
    setStep("resolving");
    setErrors([]);
    setResolved(null);
    try {
      const result = await runtime.resolveInstrument(trimmed, settings);
      if (!mountedRef.current) return;
      const nextDraft = draftFromResolvedInstrument(result);
      setResolved(result);
      setDraft(nextDraft);
      setCustomLanguage(undefined);
      setTickerEdited(false);
      setStep("configure");
    } catch (error) {
      if (!mountedRef.current) return;
      setErrors([errorMessage(error, t("instrumentResolveFailed"))]);
      setStep("error");
    }
  }

  function selectInstrument(candidate: ResolvedInstrumentAlternative) {
    if (!resolved || candidate.ticker === resolved.ticker) return;
    const { query: originalQuery, alternatives, ...primary } = resolved;
    const next = { ...candidate, query: originalQuery, alternatives: [primary, ...alternatives].filter(item => item.ticker !== candidate.ticker) };
    setResolved(next);
    const selectedDraft = draftFromResolvedInstrument(next);
    setDraft(current => ({ ...current, ticker: selectedDraft.ticker, instrumentName: selectedDraft.instrumentName, assetType: selectedDraft.assetType, analysts: selectedDraft.analysts }));
    setTickerEdited(false);
  }

  function backToSearch() {
    setStep("search");
    setErrors([]);
    setResolved(null);
    setTickerEdited(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setErrors([]);
    try {
      const result = await createAndQueueTask({ ...draft, outputLanguage });
      if (!mountedRef.current) return;
      setErrors(result.errors);
      if (result.task) {
        router.push(taskDetailHref(result.task.id));
        return;
      }
    } catch (error) {
      setErrors([errorMessage(error, t("analysisRequestFailed"))]);
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setSubmitting(false);
    }
  }

  async function openFictionalDemo() {
    if (!canSubmit || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try { const task = await createDemoTask(); if (task && mountedRef.current) router.push(taskDetailHref(task.id)); }
    finally { submittingRef.current = false; if (mountedRef.current) setSubmitting(false); }
  }

  if (step === "search" || step === "resolving" || step === "error") {
    return <InstrumentSearch language={settings.systemLanguage} query={query} setQuery={setQuery} resolving={step === "resolving"}
      submitting={submitting} demoDisabled={!canSubmit} errors={errors} onSearch={resolveQuery} onDemo={openFictionalDemo} />;
  }

  return (
    <section className="space-y-5">
      {resolved && <InstrumentMatch instrument={resolved} language={settings.systemLanguage} onBack={backToSearch} onSelect={selectInstrument} />}

      <section className="surface p-5 sm:p-6">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-white">{t("confirmTask")}</h2>
          <p className="mt-2 text-sm text-zinc-400">{t("confirmTaskHint")}</p>
        </div>
        <form onSubmit={submit} className="grid gap-5 md:grid-cols-2">
          <label className="field-label">{t("ticker")}
            <input className="field-input" value={draft.ticker} onChange={(event) => patchDraft({ ticker: event.target.value, instrumentName: "" }, { tickerEdited: true })} placeholder={t("tickerPlaceholder")} />
            {tickerEdited && <span className="mt-2 block text-xs font-normal text-amber-300">{t("tickerEditedHint")}</span>}
          </label>
          <label className="field-label">{t("analysisDate")}
            <input className="field-input" type="date" value={draft.analysisDate} onChange={(event) => patchDraft({ analysisDate: event.target.value })} />
          </label>
          <label className="field-label">{t("assetType")}
            <select className="field-input" value={draft.assetType} onChange={(event) => patchDraft({ assetType: event.target.value as AssetType })}>
              <option value="stock">{t("stock")}</option>
              <option value="crypto">{t("crypto")}</option>
            </select>
          </label>
          <label className="field-label">{t("researchDepth")}
            <select className="field-input" value={draft.researchDepth} onChange={(event) => patchDraft({ researchDepth: Number(event.target.value) })}>
              <option value={1}>{t("shallow")} · {settings.systemLanguage === "en" ? "1 round" : t("round", { count: 1 })}</option>
              <option value={3}>{t("medium")} · {t("round", { count: 3 })}</option>
              <option value={5}>{t("deep")} · {t("round", { count: 5 })}</option>
            </select>
          </label>
          <label className="field-label">{t("outputLanguage")}
            <input className="field-input" value={outputLanguage} onChange={(event) => setCustomLanguage(event.target.value)} placeholder={t("outputLanguagePlaceholder")} />
          </label>
          <TickerFormatGuide />
          {resolved && shouldWarnNonCompany(resolved) && (
            <div className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-4 text-sm leading-6 text-amber-200 md:col-span-2">
              {t("nonCompanyFundamentalsHint")}
            </div>
          )}
          <AnalystSelector analysts={draft.analysts} assetType={assetType} onChange={(analysts) => patchDraft({ analysts })} />
          <ErrorList errors={errors} />
          <div className="flex justify-end gap-3 md:col-span-2">
            <Link href="/" className="vercel-button-secondary" aria-disabled={submitting}>{t("cancel")}</Link>
            <button type="submit" disabled={!canSubmit} aria-busy={waiting} className="vercel-button disabled:cursor-not-allowed disabled:opacity-70">
              {waiting && <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />}
              <span aria-live="polite">{submitLabel}</span>
            </button>
          </div>
        </form>
      </section>
    </section>
  );
}

function draftFromResolvedInstrument(instrument: ResolvedInstrument): NewTaskDraft {
  const assetType = detectAssetType(instrument.ticker, instrument.assetType);
  const analysts = defaultAnalystsForInstrument(instrument);
  return {
    ...defaultTaskDraft(),
    ticker: instrument.ticker,
    instrumentName: instrument.displayName,
    assetType,
    analysts: normalizeAnalystsForAssetType(analysts, assetType),
  };
}

function defaultAnalystsForInstrument(instrument: ResolvedInstrument): AnalystKey[] {
  if (instrument.assetType === "crypto") return ["market", "social", "news"];
  if (shouldWarnNonCompany(instrument)) return ["market", "news"];
  return ["market", "social", "news", "fundamentals"];
}

function shouldWarnNonCompany(instrument: ResolvedInstrument) {
  const quoteType = instrument.quoteType.toUpperCase();
  return ["ETF", "INDEX", "MUTUALFUND", "FUTURE", "CURRENCY"].some((type) => quoteType.includes(type));
}
