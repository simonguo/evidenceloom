const ui = { en: false, tab: "track", filter: "all", selected: "EVDM" };
let state = initialState();
const t = (zh, en) => (ui.en ? en : zh);
const tr = (pair) => pair[Number(ui.en)];
const safe = (s) =>
  String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const short = (date) => date.slice(5).replace("-", "/");
const nameOf = (s) => tr(s.name);
const statusOf = (p) => (p.held ? t("持仓", "Held") + (p.weight ? ` ${p.weight}%` : "") : t("自选", "Watching"));
const dateNow = () => sessions[state.day];
const tabs = {
  track: ["radar", "跟踪中心", "Tracking"],
  risk: ["pie", "组合风险", "Exposure"],
  journal: ["book", "决策日志", "Journal"],
};
const reasons = {
  changed: ["评级变化", "Rating changed"],
  gap: ["证据不足", "Missing data"],
  restored: ["证据补齐", "Data restored"],
  price: ["触及价格线", "Price crossed"],
};
function nav() {
  return `<div class="brand">${brand()}</div><nav aria-label="${t("主导航", "Main")}">${Object.entries(tabs)
    .map(
      ([k, [i, zh, en]]) =>
        `<button data-tab="${k}" ${ui.tab === k ? 'aria-current="page"' : ""}>${icon(i, 18)}${t(zh, en)}</button>`,
    )
    .join("")}</nav>
    <div class="tools"><span class="demo">${t("虚构演示", "Fictional demo")}</span>
    <button data-do="language">${icon("globe", 16)}${t("EN", "中文")}</button>
    <button data-do="reset" title="${t("重置演示", "Reset demo")}" aria-label="${t("重置演示", "Reset demo")}">${icon("reset")}</button></div>`;
}
function identity(stock) {
  return `<span class="identity">${badge(stock)}<span><b>${nameOf(stock)}</b><small>${stock.id}.TEST</small></span></span>`;
}
function price(r) {
  return `<span class="price">${r.close.toFixed(2)}<small class="${r.change >= 0 ? "pos" : "neg"}">${r.change > 0 ? "+" : ""}${r.change.toFixed(2)}%</small></span>`;
}
function hero(rows) {
  const pending = rows.filter((r) => r.pending).length;
  const changed = rows.filter((r) => changedToday(r)).length;
  const day = [t("周五", "Fri"), t("周一", "Mon"), t("周二", "Tue")][state.day];
  const headline = pending
    ? t(
        `<em>${pending}</em> 只股票需要关注`,
        `<em>${pending}</em> ${pending === 1 ? "stock needs" : "stocks need"} attention`,
      )
    : rows.length
      ? t("没有待处理的提醒", "You're all caught up")
      : t("跟踪你的第一只股票", "Track your first stock");
  const total = rows.length;
  return `<section class="hero">${weave}<div>
    <div class="date">${icon("sun", 18)}${t("收盘简报", "Closing brief")}<span>${dateNow().replaceAll("-", ".")} &nbsp; ${day} · 16:30</span></div>
    <h1>${headline}</h1><div class="hero-info"><span>${t(`跟踪 ${total} 只`, `Tracking ${total}`)}</span>
    <span>${t(`${changed} 只今日调级`, `${changed} rerated today`)}</span>
    <span>${t(`${rows.filter((r) => r.kind === "check").length} 只证据不足`, `${rows.filter((r) => r.kind === "check").length} with data gaps`)}</span></div></div>
    <div class="actions"><button data-do="brief" class="dark">${icon("file")}${t("查看简报", "Read brief")}</button>
    ${
      state.day < 2
        ? `<button data-do="next" class="dark">${icon("fast")}${t("模拟下一交易日", "Next session")}</button>`
        : `<button data-do="reset" class="dark">${icon("reset")}${t("重新演示", "Restart demo")}</button>`
    }</div></section>`;
}
function filtered(rows) {
  return rows
    .filter((r) => ({ all: true, held: r.plan.held, watch: !r.plan.held, pending: r.pending })[ui.filter])
    .sort((a, b) => Number(b.pending) - Number(a.pending));
}
function changedToday({ previous, report }) {
  return (
    previous &&
    previous.rating !== "REVIEW" &&
    report.rating !== "REVIEW" &&
    previous.rating !== report.rating &&
    report.date === dateNow()
  );
}
function rating(r) {
  return `<span class="rating">${changedToday(r) ? `<span>${tr(labels[r.previous.rating])}</span>${icon("arrow", 14)}` : ""}${tr(labels[r.report.rating])}</span>`;
}
function table(rows, visible) {
  return `<section class="card list"><div class="list-head"><h2>${t("我的跟踪", "My watchlist")}</h2>
      <button class="gold" data-do="add">${icon("plus")}${t("添加跟踪", "Track a stock")}</button></div>
    <div class="filters">${[
      ["all", t("全部", "All")],
      ["pending", t("待看", "To review")],
      ["held", t("持仓", "Held")],
      ["watch", t("自选", "Watching")],
    ]
      .map(
        ([k, v]) =>
          `<button data-filter="${k}" aria-pressed="${ui.filter === k}">${v} <span>${rows.filter((r) => ({ all: true, held: r.plan.held, watch: !r.plan.held, pending: r.pending })[k]).length}</span></button>`,
      )
      .join("")}</div>
    <div class="row columns"><span>${t("股票", "Stock")}</span><span class="trend">${t("近期走势", "Trend")}</span><span>${t("收盘价", "Close")}</span><span>${t("研究评级", "Rating")}</span><span>${t("关注重点", "Focus")}</span></div>
    ${
      visible
        .map(
          (r) => `<button data-row="${r.stock.id}" aria-pressed="${ui.selected === r.stock.id}" class="row item">
      ${r.pending ? `<span class="dot"><span class="sr">${t("待看", "Unread")}</span></span>` : ""}${identity(r.stock)}
      ${spark(r.stock, state.day, r.change)}${price(r)}<span class="ratings">${rating(r)}<small>${short(r.report.date)} · v${r.report.version}</small></span>
      <span class="focus"><span class="chip ${r.kind}">${tr(r.action)}</span><small>${statusOf(r.plan)}</small></span></button>`,
        )
        .join("") || `<p class="empty">${t("这里暂时没有股票。", "No stocks in this view.")}</p>`
    }
    <div class="list-footer">${icon("info", 15)}${t("收盘价和研究评级独立更新。选择股票可查看评级日期与依据。", "Prices and ratings update separately. Select a stock for report dates and evidence.")}</div></section>`;
}
function detail(r) {
  if (!r)
    return `<section class="card empty">${t("选择股票查看变化和复核条件。", "Select a stock to inspect changes.")}</section>`;
  const { stock: s, plan: p, report: f, previous: v } = r;
  const signal = r.events.find((e) => e.type === "price");
  const thesis = p.note ?? tr(s.thesis);
  const weight = exposure(state, s.sector);
  const limitText =
    weight === state.limit
      ? t("达到自设上限", "At your limit")
      : t(`超过自设上限 ${state.limit}%`, `Above your ${state.limit}% limit`);
  return `<section id="detail" tabindex="-1" class="card detail">
    <div class="between">${identity(s)}<button class="quiet" data-do="edit">${icon("edit")}${t("跟踪设置", "Edit plan")}</button></div>
    <div class="callout ${r.kind}"><div class="between"><h2>${tr(r.action)}</h2><span>${statusOf(p)}</span></div>
      <div class="from">${v ? `${short(v.date)} ${tr(labels[v.rating])} ${icon("arrow", 16)}` : ""}<strong>${short(f.date)} ${tr(labels[f.rating])}</strong></div>
      ${f.date !== dateNow() ? `<small>${t("今天没有新报告，以上为历史判断。", "No new report today. The assessment above is historical.")}</small>` : ""}</div>
    ${r.due.length ? `<button data-tab="journal" class="text">${t("有到期的决定待复盘", "A decision is due for review")}${icon("go")}</button>` : ""}
    ${signal ? `<p class="alert">${short(sessions[signal.d])} · ${t("收盘价越过设定线", "Close crossed your level")} ${p.level.toFixed(2)}</p>` : ""}
    ${thesis ? `<div class="copy"><h3>${t("我的关注点", "My thesis")}</h3><p>${safe(thesis)}</p></div>` : ""}
    <div class="copy"><div class="between"><h3>${t("关键证据", "Key evidence")}</h3>
      <button class="text" data-do="compare">${t("查看依据", "View evidence")}${icon("go", 14)}</button></div>
      <p>${tr(f.fact)}</p><p>${tr(f.interpretation)}</p></div>
    ${r.concentrated ? `<button class="risk-link" data-tab="risk">${icon("pie", 16)}${tr(sectors[s.sector])} ${weight}% · ${limitText} ${icon("go", 14)}</button>` : ""}
    <div class="copy"><h3>${t("下一步验证", "What to check next")}</h3>
      <p>${tr(f.next)}</p>
      <small class="next">${icon("bell", 15)}${t("下次简报", "Next brief")} · ${tr(nextCheck(p, state.day))}${p.level ? ` · ${p.direction === "up" ? "↑" : "↓"} ${p.level.toFixed(2)}` : ""}</small></div>
    <div class="actions"><button class="dark" data-do="seen" ${r.events.length ? "" : "disabled"}>${icon("check")}${r.events.length ? t("标为已阅", "Mark read") : t("已阅", "Read")}</button>
    <button class="gold" data-do="record">${icon("pen", 16)}${t("记录决定", "Log decision")}</button></div>
    <button class="quiet back" data-do="back">${t("返回跟踪列表", "Back to list")}</button></section>`;
}
function risk(rows) {
  const held = rows.filter((r) => r.plan.held);
  const total = exposure(state);
  return `<section class="subpage"><div class="between"><h1>${t("组合风险", "Portfolio exposure")}</h1>
    <button class="dark" data-do="limit">${icon("edit")}${t("设置行业上限", "Set sector limit")}</button></div>
    <p>${t(`已录入 ${held.length} 只持仓，已知权重合计 ${total}%。其余仓位未知，未按现金处理。`, `Tracking ${held.length} holdings with ${total}% in known weights. The rest is unknown, including cash.`)}</p>
    <div class="panels"><section class="card inset"><h2>${t("行业集中度", "Sector concentration")}</h2>
      <p>${t(`每个行业占整个组合的比例 · 自设上限 ${state.limit}%`, `Weight in total portfolio · Your limit is ${state.limit}% per sector`)}</p>
      ${Object.keys(sectors)
        .filter((k) => held.some((r) => r.stock.sector === k))
        .map((k) => {
          const n = exposure(state, k);
          const partial = held.some((r) => r.stock.sector === k && !r.plan.weight);
          const amount = !n ? t("权重未知", "Unknown weight") : (partial ? "≥ " : "") + n + "%";
          const flag =
            n > state.limit ? t("· 超限", "· Over limit") : n === state.limit ? t("· 已达上限", "· At limit") : "";
          return `<div class="sector"><div class="between">${tr(sectors[k])}<strong class="${n >= state.limit ? "neg" : ""}">${amount} ${flag}</strong></div>
        <div class="bar"><div style="width:${n}%;background:${n > state.limit ? "var(--rose)" : "var(--gold)"}"></div><i style="left:${state.limit}%"></i></div>
        <small>${held
          .filter((r) => r.stock.sector === k)
          .map((r) => nameOf(r.stock))
          .join(" · ")}</small></div>`;
        })
        .join("")}
      <p>${t("权重来自手动填写，未填的持仓不计入合计。评级上调时也会先检查行业上限。", "Only manually entered weights count. Check sector limits even when a rating improves.")}</p></section>
      <section class="card inset"><h2>${t("持仓明细", "Holdings")}</h2>${held.map((r) => `<button class="holding between" data-jump="${r.stock.id}">${identity(r.stock)}<span>${r.plan.weight ? r.plan.weight + "%" : t("权重未知", "Unknown weight")}${icon("go")}</span></button>`).join("")}
      <button class="text" data-tab="track">${t("返回跟踪中心", "Back to tracking")}${icon("arrow")}</button></section></div></section>`;
}
function journal() {
  return `<section class="subpage"><div class="between"><h1>${t("决策日志", "Decision journal")}</h1><button class="dark" data-tab="track">${t("返回跟踪中心", "Back to tracking")}${icon("arrow")}</button></div>
    <p>${t("保留当时的判断和理由。记录意向不会修改持仓，也不会交易。", "Original decisions and reasons stay intact. Logging intent does not change holdings or place orders.")}</p>
    ${
      state.journal.length
        ? state.journal
            .map((j, i) => {
              const s = stories.find((item) => item.id === j.id);
              const due = j.due && j.due <= dateNow() && !j.closed;
              return `<article class="card inset entry"><div class="between">${identity(s)}
        <span>${short(j.date)} · ${statusOf(j)} · ${t("当时评级", "Original rating")} ${tr(labels[j.rating])} v${j.version}</span></div>
        <h2>${tr(choices[j.choice])}</h2><p>${safe(j.reason)}</p>
        ${
          j.closed
            ? `<p>${short(j.closed.date)} · ${t("复盘", "Review")} · ${tr(labels[j.closed.rating])} v${j.closed.version} · ${safe(j.closed.note)}</p>`
            : `<div class="between"><small>${j.due ? `${t("复盘日", "Review")} ${j.due}` : t("未设复盘日", "No review scheduled")}</small>
          <button class="${due ? "gold" : "dark"}" data-review="${i}">${due ? t("到期复盘", "Review now") : t("对照最新证据", "Compare evidence")}${icon("arrow")}</button></div>`
        }</article>`;
            })
            .join("")
        : `<div class="card empty">${icon("book", 28)}<h2>${t("下次复盘时，记得当时的理由", "Remember your reasoning")}</h2>
      <p>${t("在跟踪详情点击「记录决定」，即使选择暂时不动也值得记录。", "Use Log decision on a stock, even if you choose to do nothing.")}</p></div>`
    }</section>`;
}
