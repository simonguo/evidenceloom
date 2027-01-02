const board = document.querySelector("#board");
const message = document.querySelector("#message");
let timeout;
function toast(text) {
  clearTimeout(timeout);
  message.textContent = text;
  timeout = setTimeout(() => {
    message.textContent = "";
  }, 3200);
}
function selected() {
  return tracked(state).find((r) => r.stock.id === ui.selected);
}
function render(focus, reveal = false) {
  const rows = tracked(state);
  const visible = filtered(rows);
  if (!visible.some((r) => r.stock.id === ui.selected)) ui.selected = visible[0]?.stock.id;
  document.documentElement.lang = ui.en ? "en" : "zh-CN";
  document.title = `${tr(tabs[ui.tab].slice(1))} · Evidence Loom`;
  document.querySelector("#top").innerHTML = nav();
  board.innerHTML =
    ui.tab === "risk"
      ? risk(rows)
      : ui.tab === "journal"
        ? journal()
        : `${hero(rows)}<div class="panels">${table(rows, visible)}${detail(visible.find((r) => r.stock.id === ui.selected))}</div>`;
  document.querySelector("#about").innerHTML =
    `${icon("info", 15)}${t("交互原型 · 2025 年 2 月的三个模拟交易日。数据全部虚构，刷新即重置；不联网、不交易。", "Interactive prototype · Three simulated sessions in February 2025. Fictional data resets on reload. No network or orders.")}`;
  if (reveal) {
    const panel = document.querySelector("#detail");
    if (panel && matchMedia("(max-width: 970px)").matches) {
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "start" });
      return;
    }
  }
  if (focus) document.querySelector(focus)?.focus({ preventScroll: true });
}
function jump(id) {
  if (modal.open) modal.close();
  Object.assign(ui, { selected: id, tab: "track", filter: "all" });
  window.scrollTo(0, 0);
  render(`[data-row="${id}"]`, true);
}
function nextSession() {
  if (state.day >= sessions.length - 1) return;
  state.day++;
  ui.filter = "all";
  const rows = tracked(state);
  const latest = rows.filter(
    (r) => r.events.some((e) => e.d === state.day) || r.due.some((j) => j.due === dateNow()),
  );
  ui.selected = latest.find((r) => r.stock.id === ui.selected)?.stock.id || latest[0]?.stock.id || ui.selected;
  render(state.day === sessions.length - 1 ? '.hero [data-do="reset"]' : '[data-do="next"]');
  toast(
    t(
      `${dateNow()} 收盘 · ${latest.length} 只股票有新提醒`,
      `${dateNow()} close · ${latest.length} stocks with new alerts`,
    ),
  );
}
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  const { tab, filter, row, jump: target, review, do: cmd } = button.dataset;
  if (target) return jump(target);
  if (review !== undefined) return reviewDialog(Number(review));
  if (tab) {
    ui.tab = tab;
    window.scrollTo(0, 0);
    return render(`nav [data-tab="${tab}"]`);
  }
  if (filter) {
    ui.filter = filter;
    return render(`[data-filter="${filter}"]`);
  }
  if (row) {
    ui.selected = row;
    return render(`[data-row="${row}"]`, true);
  }
  switch (cmd) {
    case "back":
      document.querySelector(`[data-row="${ui.selected}"]`)?.focus({ preventScroll: true });
      return document.querySelector(".list").scrollIntoView();
    case "language":
      ui.en = !ui.en;
      message.textContent = "";
      return render('[data-do="language"]');
    case "next":
      return nextSession();
    case "brief":
      return briefDialog();
    case "edit":
      return planDialog(ui.selected, true);
    case "compare":
      return compareDialog(selected());
    case "record":
      return recordDialog(selected());
    case "add": {
      const available = stories.find((s) => !state.plans[s.id]);
      if (!available) return toast(t("已跟踪全部示例报告。", "All sample reports are tracked."));
      return planDialog(available.id, false);
    }
    case "seen":
      selected().plan.seen = state.day;
      render(`[data-row="${ui.selected}"]`);
      return toast(t("已阅，复盘提醒仍会保留。", "Read. Review reminders stay active."));
    case "remove":
    case "reset":
    case "limit":
      return confirmDialog(cmd);
    case "close":
      return modal.close();
  }
});
modal.addEventListener("change", (event) => {
  const el = event.target;
  if (el.id === "pick") {
    planDialog(el.value, false);
    modal.querySelector("#pick").focus();
  }
  if (el.name === "status") modal.querySelector('[name="weight"]').disabled = el.value !== "held";
});
modal.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target,
    values = Object.fromEntries(new FormData(form));
  const error = (text) => {
    modal.querySelector("#error").textContent = text;
  };
  let msg = t("已保存", "Saved");
  switch (form.dataset.form) {
    case "reset":
      state = initialState();
      Object.assign(ui, { selected: "EVDM", tab: "track", filter: "all" });
      msg = t("演示已重置", "Demo reset");
      break;
    case "remove":
      delete state.plans[ui.selected];
      msg = t("已取消跟踪", "Tracking stopped");
      break;
    case "limit":
      state.limit = Number(values.limit);
      break;
    case "plan": {
      const { id, pace, direction, note } = values;
      const held = values.status === "held",
        weight = held ? Number(values.weight) : 0;
      const old = state.plans[id],
        level = Number(values.level) || null;
      if (Math.round((exposure(state) - (old?.weight || 0) + weight) * 10) > 1000)
        return error(t("已知持仓合计不能超过 100%。", "Known weights cannot exceed 100%."));
      const sameRule = old?.level === level && old?.direction === direction;
      const keepSample = old?.note === null && tr(stories.find((s) => s.id === id).thesis) === note.trim();
      state.plans[id] = {
        held,
        weight,
        pace,
        direction,
        note: keepSample ? null : note.trim(),
        level,
        start: sameRule ? old.start : state.day,
        seen: old?.seen ?? state.day,
      };
      Object.assign(ui, { selected: id, filter: "all" });
      msg = t("跟踪已保存 · ", "Plan saved · ") + tr(nextCheck(state.plans[id], state.day));
      break;
    }
    case "record": {
      if (!values.reason.trim()) return error(t("请写下理由。", "Please enter a reason."));
      const { stock, report, plan } = selected();
      state.journal.unshift({
        id: stock.id,
        date: dateNow(),
        held: plan.held,
        weight: plan.weight,
        version: report.version,
        rating: report.rating,
        choice: values.choice,
        reason: values.reason.trim(),
        due: values.due,
      });
      plan.seen = state.day;
      msg = t("已记录，可在「决策日志」复盘。", "Saved to your journal.");
      break;
    }
    case "review": {
      if (!values.note.trim()) return error(t("请写下复盘结论。", "Please enter a review."));
      const j = state.journal[Number(values.index)];
      const report = reportsAt(
        stories.find((s) => s.id === j.id),
        state.day,
      ).at(-1);
      j.closed = { date: dateNow(), rating: report.rating, version: report.version, note: values.note.trim() };
      break;
    }
    default:
      return;
  }
  modal.close();
  render(
    ui.tab === "track" ? `[data-row="${ui.selected}"]` : `nav [data-tab="${ui.tab}"]`,
    form.dataset.form === "plan",
  );
  toast(msg);
});
render();
