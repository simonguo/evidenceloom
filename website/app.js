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
  $("#number").textContent = "0" + (index + 1) + " / 03";
}

function setLanguage(en) {
  english = en;
  document.documentElement.lang = en ? "en" : "zh-CN";
  $("meta[name=description]").content = en
    ? "Explore a local-first AI research workspace, follow bull and bear debates and review sources. Download Evidence Loom for macOS."
    : "用 Evidence Loom 在桌面上组织多智能体投研。查看多空辩论、核对原始证据、管理历史报告，下载 macOS 客户端。";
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
  play();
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
}
document.addEventListener("click", (event) => {
  menu(!!event.target.closest("#menu") && !$("#navigation").classList.contains("open"));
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

// Decorative, deterministic candles sit on the margins of the engraving.
function drawMarket() {
  const field = $(".market");
  const svg = (tag, attrs) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, String(value)));
    field.appendChild(el);
  };
  const wave = [
    0, 12, 8, -13, 6, 19, 12, -6, 26, 13, -12, -9, 19, 17, -14, 4, 25, 9, -4, -17, 3, 11, 14, 5, -7, 12, 25,
  ];
  for (const right of [false, true]) {
    let last = right ? 718 : 166;
    wave.forEach((move, i) => {
      const x = right ? 1436 - i * 15 : i * 15 + 4;
      const y = last - move * 0.57;
      const color = move > 0 ? "#ff592d" : "#22221c";
      const opacity = (1 - Math.abs(i - 12) / 15) * 0.68;
      svg("path", {
        d: "M" + x + " " + (Math.min(y, last) - 5 - (i % 6)) + "V" + (Math.max(y, last) + 7 + ((i * 7) % 8)),
        stroke: color,
        "stroke-width": 1,
        opacity,
      });
      svg("rect", {
        x: x - 3.5,
        y: Math.min(last, y),
        height: Math.max(3, Math.abs(y - last)),
        width: 7,
        fill: color,
        opacity,
      });
      last = y;
    });
  }
}
drawMarket();
const hero = $(".hero");
const art = $(".art");
hero.onpointermove = ({ clientX, clientY, pointerType }) => {
  if (reduce.matches || pointerType !== "mouse") return;
  art.style.setProperty("--dx", (clientX / innerWidth - 0.5) * 15 + "px");
  art.style.setProperty("--dy", (clientY / innerHeight - 0.5) * 16 + "px");
};
new IntersectionObserver(([{ isIntersecting }]) => {
  all(".ring,.eyebrow b").forEach(
    (node) => (node.style.animationPlayState = isIntersecting ? "running" : "paused"),
  );
}).observe(hero);
