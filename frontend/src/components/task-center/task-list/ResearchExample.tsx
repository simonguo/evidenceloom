import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, FlaskConical, Loader2, ScanEye, ShieldAlert, TrendingUp } from "lucide-react";
import { useTaskCenter } from "../context";
import { reportHref } from "../utils";
import { ExampleChart } from "./ExampleChart";

export function ResearchExample() {
  const { settings, createDemoTask, setNotice } = useTaskCenter();
  const zh = settings.systemLanguage === "zh";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  async function openExample() {
    if (busy) return;
    setBusy(true);
    try {
      const demo = await createDemoTask();
      if (mounted.current && demo?.reportVersions.length) router.push(reportHref(demo.id, demo.reportVersions[0].id));
    } catch {
      if (mounted.current) setNotice(zh ? "无法打开示例报告，请重试。" : "Could not open the sample report. Please try again.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  const factors = [
    { title: zh ? "看多依据" : "Bull case", icon: TrendingUp, color: "bg-emerald-400/10 text-emerald-400",
      text: zh ? "营收增长 12%，新产线进入试产阶段。" : "Revenue grew 12% and the new line entered trial production." },
    { title: zh ? "主要风险" : "Key risks", icon: ShieldAlert, color: "bg-rose-400/10 text-rose-400",
      text: zh ? "毛利率从 31% 降至 28%，两家客户延期验收。" : "Margins fell from 31% to 28%. Two customers deferred acceptance." },
    { title: zh ? "跟踪条件" : "What to watch", icon: ScanEye, color: "bg-sky-400/10 text-sky-300",
      text: zh ? "跟踪客户验收进度和放量突破 44.10 的信号。" : "Watch for a sustained break above 44.10 on volume and customer sign-off." },
  ];
  return <section aria-labelledby="example-title">
    <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-3">
        <h2 id="example-title" className="text-lg font-semibold tracking-tight text-white">{zh ? "研究速览" : "Research brief"}</h2>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-300">
          <FlaskConical className="size-3.5" />{zh ? "虚构示例" : "Fictional example"}
        </span>
      </div>
      <button type="button" disabled={busy} onClick={openExample} className="inline-flex items-center gap-1 py-1 text-[13px] font-medium text-gold hover:underline">
        {zh ? "打开示例报告" : "Open sample report"}{busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUpRight className="size-4" />}
      </button>
    </div>
    <div className="surface grid lg:grid-cols-[1.15fr_1fr]">
      <ExampleChart language={settings.systemLanguage} />
      <div className="flex flex-col justify-between gap-5 border-t border-white/[0.09] p-5 sm:p-6 lg:border-l lg:border-t-0 lg:px-8">
        <div>
          <div className="flex items-center gap-3">
            <h3 className="text-base font-semibold text-white">{zh ? "投资结论" : "Investment conclusion"}</h3>
            <span className="rounded-md border border-gold/20 bg-gold/10 px-2.5 py-0.5 text-[13px] font-semibold text-gold">{zh ? "持有" : "Hold"}</span>
          </div>
          <p className="mt-2 text-sm leading-6 text-zinc-300">{zh ? "增长预期与交付风险大致平衡，暂不新增仓位。" : "Growth and delivery risks are balanced. Hold off on adding exposure."}</p>
        </div>
        <dl className="grid gap-4 border-t border-white/[0.08] pt-5">
          {factors.map(({ title, text, icon: Icon, color }) => <div key={title} className="relative pl-12">
            <dt className="text-sm font-medium text-zinc-100"><span className={`absolute left-0 top-1 grid size-9 place-items-center rounded-lg ${color}`}><Icon className="size-[18px]" /></span>{title}</dt>
            <dd className="mt-0.5 text-[13px] leading-5 text-zinc-400">{text}</dd>
          </div>)}
        </dl>
      </div>
    </div>
  </section>;
}
