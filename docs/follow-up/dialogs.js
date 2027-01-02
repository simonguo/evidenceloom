const modal = document.querySelector("#modal");
function show(title, body, submit, form = "") {
  modal.innerHTML = `<form id="dialog-form" data-form="${form}"><div class="between"><h2 id="modal-title">${title}</h2>
    <button type="button" data-do="close" class="quiet" aria-label="${t("关闭", "Close")}">${icon("x", 20)}</button></div>
    ${body}<div id="error" role="alert"></div>
    ${
      submit
        ? `<div class="actions"><button type="button" class="dark" data-do="close">${t("取消", "Cancel")}</button>
      <button class="gold">${submit}</button></div>`
        : ""
    }</form>`;
  if (!modal.open) modal.showModal();
  else modal.querySelector('[data-do="close"]').focus();
  modal.scrollTop = 0;
}
const option = (value, name, selected) =>
  `<option value="${value}" ${value === selected ? "selected" : ""}>${name}</option>`;
function planDialog(id, editing) {
  const p = state.plans[id] || { held: false, pace: "weekly", direction: "up" };
  const stock = stories.find((s) => s.id === id);
  const f = reportsAt(stock, state.day).at(-1);
  const available = stories.filter((s) => !state.plans[s.id]);
  show(
    editing ? t("跟踪设置", "Edit plan") : t("从报告开始跟踪", "Track from a report"),
    `
    ${editing ? identity(stock) : `<label>${t("已完成的研究", "Completed research")}<select id="pick">${available.map((s) => option(s.id, `${nameOf(s)} · ${s.id}.TEST`, id)).join("")}</select></label>`}
    <input type="hidden" name="id" value="${id}">
    <div class="clip"><strong>${short(f.date)} · v${f.version} · ${tr(labels[f.rating])}</strong><p>${tr(f.fact)}</p></div>
    <div class="fields"><label>${t("我的状态", "My status")}<select name="status">${option("watch", t("仅观察", "Watching"), p.held ? "" : "watch")}${option("held", t("已持有", "Holding"), p.held ? "held" : "")}</select></label>
      <label>${t("组合占比 (%)", "Weight (%)")}<input type="number" min="0.1" step="0.1" max="100" name="weight" placeholder="${t("选填", "Optional")}" value="${p.weight || ""}" ${p.held ? "" : "disabled"}></label></div>
    <label>${t("简报频率", "Digest frequency")}<select name="pace">${Object.keys(cadence)
      .map((k) => option(k, tr(cadence[k]), p.pace))
      .join("")}</select></label>
    <small>${t("评级变化、数据缺口和穿越价格线会单独提醒。", "Rating changes, data gaps and price crossings also trigger alerts.")}</small>
    <div class="fields"><label>${t("价格提醒", "Price alert")}<select name="direction">${option("up", t("收盘价上穿", "Closes up through"), p.direction)}${option("down", t("收盘价下穿", "Closes down through"), p.direction)}</select></label>
      <label>${t("设定价格", "Price level")}<input type="number" min="0.01" step="0.01" name="level" placeholder="${t("选填，现价 ", "Optional, now ")}${closeAt(stock, state.day).toFixed(2)}" value="${p.level || ""}"></label></div>
    <label>${t("我的关注点（仅作笔记）", "My thesis (note only)")}<textarea name="note" maxlength="180" placeholder="${tr(stock.thesis)}">${safe(p.note === null ? tr(stock.thesis) : p.note || "")}</textarea></label>
    <small>${t("仅演示本次会话。请勿填写真实持仓，不会调用模型。", "Session demo only. Use fictional weights. No model calls.")}</small>
    ${editing ? `<button class="text danger" type="button" data-do="remove">${t("取消跟踪", "Stop tracking")}</button>` : ""}`,
    editing ? t("保存设置", "Save plan") : t("开始跟踪", "Start tracking"),
    "plan",
  );
}
function evidenceBlock(f) {
  return `<article class="clip"><div class="between"><strong>${f.date} · v${f.version}</strong><b>${tr(labels[f.rating])}</b></div>
    <p>${tr(f.source)} · ${tr(f.fact)}</p><small>${t("研究解读", "Interpretation")} · ${tr(f.interpretation)}</small></article>`;
}
function compareDialog(r) {
  show(
    t("报告依据", "Research evidence"),
    `${identity(r.stock)}${r.history.slice(-2).map(evidenceBlock).join("")}
    <p>${t("下一步验证", "What to check next")} · ${tr(r.report.next)}</p>
    <small>${t("仅展示同一标的最近两份模拟报告。价格提醒不会改写评级。", "Up to two recent fictional reports. A price alert cannot rewrite a rating.")}</small>`,
  );
}
function recordDialog(r) {
  const keys = r.plan.held ? ["keep", "add", "trim", "exit", "check"] : ["watch", "enter", "wait", "check"];
  const next = sessions[state.day + 1] || "2025-02-26";
  show(
    t("记录我的决定", "Log decision"),
    `${identity(r.stock)}
    <p>${t("报告", "Report")} v${r.report.version} · ${tr(labels[r.report.rating])} · ${statusOf(r.plan)}</p>
    <label>${t("我打算", "My intent")}<select name="choice" required><option value="">${t("请选择", "Choose")}</option>
    ${keys.map((k) => option(k, tr(choices[k]))).join("")}</select></label>
    <label>${t("理由或改变想法的条件", "Why, or what would change my mind?")}<textarea name="reason" required maxlength="300" placeholder="${tr(r.stock.thesis)}"></textarea></label>
    <label>${t("复盘提醒", "Review reminder")}<select name="due">${option(next, `${t("下一交易日", "Next session")} · ${short(next)}`)}
    ${option("2025-02-28", t("周五 · 02/28", "Friday · 02/28"))}${option("", t("暂不提醒", "No reminder"))}</select></label>
    <small>${t("只记录判断，不代表成交，持仓不会自动改变。", "Records intent only. No order or position change.")}</small>`,
    t("保存到日志", "Save to journal"),
    "record",
  );
}
function reviewDialog(index) {
  const j = state.journal[index],
    s = stories.find((stock) => stock.id === j.id);
  const f = reportsAt(s, state.day).at(-1);
  show(
    t("回看当时的决定", "Review a decision"),
    `${identity(s)}<div class="clip">${j.date} · ${tr(labels[j.rating])} v${j.version} · ${tr(choices[j.choice])}
    <p>${safe(j.reason)}</p><small>${t("当时看到的证据", "Evidence at the time")} · ${tr(s.reports[j.version - 1].fact)}</small></div>
    ${f.version === j.version ? `<p>${t("尚无新报告，原判断未重新验证。", "No newer report. The thesis has not been rechecked.")}</p>` : evidenceBlock(f)}
    <input type="hidden" name="index" value="${index}"><label>${t("哪些假设成立了？还有什么没验证？", "What held up? What is still uncertain?")}
      <textarea name="note" maxlength="300" required></textarea></label>`,
    t("完成复盘", "Save review"),
    "review",
  );
}
function briefDialog() {
  const rows = tracked(state),
    actionable = rows.filter((r) => r.pending),
    scheduled = rows.filter((r) => !r.pending && r.scheduled);
  show(
    t("我的收盘简报", "Closing brief"),
    `<small>${dateNow()} · 16:30 · ${t("星港交易所（虚构）", "Aster Exchange (fictional)")}</small>
    <h3>${t("待处理", "Needs attention")} · ${actionable.length}</h3>
    ${actionable
      .map(
        (r) => `<button type="button" class="brief" data-jump="${r.stock.id}">
      <b>${nameOf(r.stock)} · ${tr(r.action)}</b> ${icon("go", 15)}
      <span>${[...r.events.map((e) => `${short(sessions[e.d])} ${tr(reasons[e.type])}`), ...(r.due.length ? [t("复盘到期", "Review due")] : [])].join(" · ")}</span>
      <span>${short(r.report.date)} ${changedToday(r) ? tr(labels[r.previous.rating]) + " → " : ""}${tr(labels[r.report.rating])} · ${tr(r.report.fact)}</span></button>`,
      )
      .join("")}
    <h3>${t("定期汇总", "Scheduled digest")} · ${scheduled.length}</h3>
    ${scheduled
      .map(
        (
          r,
        ) => `<button class="brief" type="button" data-jump="${r.stock.id}"><b>${nameOf(r.stock)}</b> · ${tr(cadence[r.plan.pace])}
      <span>${r.close.toFixed(2)} · ${t("上次报告", "Last report")} ${short(r.report.date)} · ${tr(labels[r.report.rating])}</span></button>`,
      )
      .join("")}
    <small>${t("没有新报告时只引用原评级与日期。周报和仅重要变化的股票，非到期日没有新提醒就不打扰。", "Ratings keep their original dates. Weekly and change-only plans stay quiet between updates.")}</small>`,
  );
}
function confirmDialog(kind) {
  const prompts = {
    remove: [
      t("取消跟踪", "Stop tracking"),
      t(
        "移除该股的提醒和模拟持仓，已保存的决策日志仍可复盘。",
        "Remove the plan and simulated position. Journal entries remain available.",
      ),
    ],
    reset: [
      t("重置演示", "Reset demo"),
      t(
        "恢复第一个交易日，清除本次模拟中的设置和日志。",
        "Return to the first session and clear demo changes and notes.",
      ),
    ],
    limit: [
      t("设置行业上限", "Set sector limit"),
      `<label>${t("单个行业占整个组合的上限 (%)", "Sector weight limit (%)")}<input type="number" name="limit" required min="1" max="100" value="${state.limit}"></label>`,
    ],
  };
  const [title, body] = prompts[kind];
  show(title, body, t("确认", "Confirm"), kind);
}
