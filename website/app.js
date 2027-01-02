"use strict";

const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const preview = $("#preview");
const steps = all(".steps [data-image]");
const zoom = $("#zoom");
let english = false;
let step = 0;
let playback;

function show(index) {
  step = index;
  steps.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
  const current = steps[index];
  preview.src = "media/" + current.dataset.image + (english ? "-en.webp" : "-zh.webp");
  preview.alt = current.querySelector("strong").textContent;
  $("#number").textContent = "0" + (index + 1) + " / " + String(steps.length).padStart(2, "0");
}

function setLanguage(en) {
  english = en;
  document.documentElement.lang = en ? "en" : "zh-CN";
  $("meta[name=description]").content = en
    ? "Follow a stock from the first bull and bear debate to a saved report, price alerts and a decision journal. Download Evidence Loom for macOS."
    : "用 Evidence Loom 进行多智能体投研，查看多空辩论，核对报告依据，持续跟踪股票与复盘决策。下载开源 macOS 客户端。";
  document.title = en
    ? "Evidence Loom · Open-source AI market research"
    : "Evidence Loom · 开源 AI 投研工作台";
  for (const node of all("[data-en]")) {
    node.dataset.zh ??= node.textContent;
    node.textContent = en ? node.dataset.en : node.dataset.zh;
  }
  for (const node of all("[data-label]")) {
    node.dataset.zhLabel ??= node.getAttribute("aria-label");
    node.setAttribute("aria-label", en ? node.dataset.label : node.dataset.zhLabel);
  }
  for (const link of all("[data-doc]")) {
    link.href = "https://github.com/simonguo/evidenceloom/blob/main/" + (en ? "README.md" : "README_zh.md");
  }
  $("#lang span").textContent = en ? "中文" : "EN";
  $("#lang").lang = en ? "zh-CN" : "en";
  $("#lang").setAttribute("aria-label", en ? "中文 · 切换到中文" : "EN · Switch to English");
  show(step);
  selectDay(day);
  renderPlayback();
}

function renderPlayback() {
  $("#auto span").textContent = playback
    ? english
      ? "Pause tour"
      : "暂停演示"
    : english
      ? "Play tour"
      : "自动演示";
  $("#auto use").setAttribute("href", playback ? "#pause" : "#play");
}
function pause() {
  clearInterval(playback);
  playback = undefined;
  renderPlayback();
}
function play() {
  pause();
  if (step === steps.length - 1) show(0);
  playback = setInterval(() => {
    show(step + 1);
    if (step === steps.length - 1) pause();
  }, 5100);
  renderPlayback();
}

// A fictional case study. All three cutoffs share a fixed scale and the chart
// displays only observations available at the selected date.
const closes = [
  41.6, 42.1, 41.93, 42.8, 43.4, 43.1, 44.1, 43.5, 43.1, 42.3, 42.6, 42.1, 42.7, 42.1, 41.88, 40.52, 40.85,
  39.3,
];
const snapshots = [
  [
    10,
    ["持有", "Hold"],
    ["2025.02.14 · 试产简报", "2025.02.14 · Pilot update"],
    [
      "新产线开始试产，毛利率从 31% 降至 28%。下一步要核对两家客户的验收时间。",
      "Pilot production started. Gross margin fell from 31% to 28%. Check when both customers plan to sign off.",
    ],
  ],
  [
    15,
    ["低配", "Underweight"],
    ["2025.02.21 · 项目进度公告", "2025.02.21 · Project update"],
    [
      "两家客户把验收推迟到下季度，合同金额未变。订单还在，收入确认却可能延后。",
      "Both customers delayed sign-off until next quarter. The order values held, but revenue could arrive later.",
    ],
  ],
  [
    17,
    ["卖出", "Sell"],
    ["2025.02.25 · 合同变更公告", "2025.02.25 · Contract update"],
    [
      "一家客户取消首批采购，另一家仍未确认验收日。原先的增长判断需要重新评估。",
      "One customer cancelled its first order. The other has yet to set a date. The growth case needs another look.",
    ],
  ],
];
let day = 0;
function selectDay(index) {
  day = index;
  const [end, rating, source, fact] = snapshots[day];
  const locale = Number(english);
  all("[data-day]").forEach((button, i) => button.setAttribute("aria-pressed", String(i === day)));
  $("#close").textContent = closes[end].toFixed(2);
  $("#rating").textContent = rating[locale];
  $("#fact").textContent = fact[locale];
  $("#source").textContent = source[locale];
  const points = closes.slice(0, end + 1).map((price, i) => [7 + i * 33.25, 12 + (44.1 - price) * 26]);
  const [x, y] = points[end];
  const path = "M" + points.map((p) => p.join(" ")).join(" L");
  $("#area").setAttribute("d", path + ` V154 H7 Z`);
  $("#cursor").setAttribute("d", `M${x} 4 V148`);
  $("#point").setAttribute("cx", x);
  $("#point").setAttribute("cy", y);
  const line = $("#trace");
  line.setAttribute("d", path);
  if (!reduce.matches && line.animate)
    line.animate([{ strokeDashoffset: "1" }, { strokeDashoffset: "0" }], {
      duration: 550,
      easing: "ease-out",
    });
}
all("[data-day]").forEach((button) => (button.onclick = () => selectDay(Number(button.dataset.day))));
let lang;
try {
  lang = localStorage.getItem("loom-lang");
} catch {}
setLanguage(lang ? lang === "en" : !navigator.language.toLowerCase().startsWith("zh"));
$("#lang").onclick = () => {
  setLanguage(!english);
  try {
    localStorage.setItem("loom-lang", english ? "en" : "zh");
  } catch {}
};
steps.forEach((button, i) => {
  button.onclick = () => {
    pause();
    show(i);
  };
});
$("#tour-link").onclick = () => {
  show(0);
  if (!reduce.matches) play();
};
$("#auto").onclick = () => (playback ? pause() : play());
$(".screen").onclick = () => {
  pause();
  $("#zoom img").src = preview.src;
  $("#zoom img").alt = preview.alt;
  zoom.showModal();
};
zoom.onclick = (e) => {
  if (e.target !== $("#zoom img")) zoom.close();
};
function menu(open) {
  $("#navigation").classList.toggle("open", open);
  $("#menu").setAttribute("aria-expanded", String(open));
  if (open) $("#navigation a").focus({ preventScroll: true });
}
document.addEventListener("click", (event) => {
  menu(!!event.target.closest("#menu") && !$("#navigation").classList.contains("open"));
});
document.addEventListener("focusin", (event) => {
  if (!event.target.closest("#menu, #navigation") && $("#navigation").classList.contains("open")) menu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && $("#navigation").classList.contains("open")) {
    menu(false);
    $("#menu").focus();
  }
});
const sections = all("main section");
const sectionObserver = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      for (const a of all("nav a")) {
        if (a.hash === "#" + (target.id || "top")) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      }
    }
  },
  { rootMargin: "-15% 0px -44% 0px" },
);
sections.forEach((section) => sectionObserver.observe(section));
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) pause();
}).observe($("#tour"));

// World times are local device time converted with the IANA time zone database.
const clocks = all("[data-zone]").map((node) => ({
  node,
  clock: node.previousElementSibling,
  format: new Intl.DateTimeFormat("en-GB", {
    timeZone: node.dataset.zone,
    timeStyle: "medium",
    hourCycle: "h23",
  }),
}));
let ticking;
function tick() {
  const date = new Date();
  for (const { node, clock, format } of clocks) {
    const text = format.format(date);
    const [hour, minute] = text.split(":").map(Number);
    node.textContent = text;
    clock.style.setProperty("--hour", hour * 30 + minute / 2 + "deg");
    clock.style.setProperty("--minute", minute * 6 + "deg");
  }
}
function visibility() {
  clearInterval(ticking);
  if (document.hidden) return pause();
  tick();
  ticking = setInterval(tick, 1000);
}
document.addEventListener("visibilitychange", visibility);
visibility();

// Only update the thread on a moving pointer. Keep artwork still in reduced motion.
const hero = $(".hero");
const thread = $(".thread");
let scheduled = false;
let lift = 0;
hero.addEventListener("pointermove", (event) => {
  if (reduce.matches || event.pointerType !== "mouse") return;
  lift = (event.clientY / window.innerHeight - 0.5) * 22;
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    thread.style.setProperty("--lift", lift + "px");
    scheduled = false;
  });
});
new IntersectionObserver(([entry]) => {
  $(".pulse").style.animationPlayState = entry.isIntersecting ? "running" : "paused";
}).observe(hero);
