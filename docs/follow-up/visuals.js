const paths = {
  radar: "M21 12a9 9 0 1 1-9-9m5.7 9A5.7 5.7 0 1 1 12 6.3M12 12l8.5-8.5M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
  book: "M6 3h13v18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm-3 15a3 3 0 0 1 3-3h13M8 8h6",
  pie: "M10 3a9 9 0 1 0 11 11H10V3Zm4-1v8h8a9 9 0 0 0-8-8Z",
  globe: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3c5 4 5 14 0 18-5-4-5-14 0-18Z",
  reset: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  sun: "M2 16h20M5 20h14M6 16a6 6 0 0 1 12 0M12 3v3M3 7l2 2m14 0 2-2",
  fast: "m4 5 8 7-8 7V5Zm9 0 8 7-8 7V5Z",
  plus: "M12 5v14M5 12h14",
  x: "m6 6 12 12M18 6 6 18",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  go: "M6 18 18 6M7 6h11v11",
  edit: "M3 7h10m4 0h4M3 17h4m4 0h10M13 4h4v6h-4ZM7 14h4v6H7Z",
  check: "m4 12 5 5L20 6",
  tick: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-13 0 3 3 5-6",
  flag: "M5 21V4c5-5 9 5 15 0v10c-6 5-10-5-15 0",
  file: "M5 3h9l5 5v13H5ZM14 3v5h5M9 12h6m-6 4h5",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.5",
  bell: "M6 10a6 6 0 0 1 12 0c0 4 2 5 2 7H4c0-2 2-3 2-7m4 10q2 2 4 0M12 2v2",
  pen: "m4 16-1 5 5-1 13-13-4-4ZM14 6l4 4",
  sail: "M3 19h18l-3 2H6ZM14 3 4 16h10ZM17 9l4 7h-4Z",
  bolt: "M14 2 4 14h7l-1 8 10-12h-7Z",
  wave: "M2 9q2.5 3 5 0t5 0 5 0 5 0M2 14q2.5 3 5 0t5 0 5 0 5 0M5 19h14",
  prism: "M12 2 2 20h20ZM12 10l-5 10m5-10 5 10",
  leaf: "M5 18C0 4 16 7 20 3c2 14-6 19-15 15Zm-2 3 12-11",
};
function icon(key, size = 17) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]}"/></svg>`;
}
function brand() {
  return `<svg width="33" height="33" viewBox="0 0 64 64" aria-hidden="true">
  <rect width="64" height="64" rx="14" fill="#edbd72"/>
  <g fill="none" stroke="#191712" stroke-linecap="square" stroke-width="4">
    <path d="M23 14v36M41 14v36M14 21h36M14 32h36M14 43h36"/>
    <path stroke="#edbd72" stroke-width="7" d="M23 16v10M41 27v10M23 38v10M36 21h10M18 32h10M36 43h10"/>
    <path d="M23 16v10M41 27v10M23 38v10M36 21h10M18 32h10M36 43h10"/>
  </g></svg>Evidence Loom`;
}
// Decorative strands, deliberately separate from the dated price charts.
const weave = (() => {
  const strands = Array.from({ length: 36 }, (_, i) => {
    const y = 110 + i * 2.4;
    return `<path d="M0 ${y} C180 ${y + 2}, 175 ${10 + i * 4}, 330 ${84 + i * 2.3} S535 ${-22 + i * 3.8}, 684 ${59 + i * 0.16} S855 ${80 + i * 4.4}, 960 ${-44 + i * 3.9}"/>`;
  }).join("");
  return `<svg class="weave" viewBox="0 0 960 175" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="gold"><stop stop-color="#edbd72" stop-opacity="0"/><stop offset=".35" stop-color="#edbd72" stop-opacity=".36"/><stop offset=".7" stop-color="#ffca80"/><stop offset="1" stop-color="#e3a561" stop-opacity=".24"/></linearGradient></defs>
    <g fill="none" stroke="url(#gold)" stroke-width=".75">${strands}</g></svg>`;
})();
function badge(stock) {
  return `<span class="logo" style="--tone:${stock.color}">${icon(stock.logo, 21)}</span>`;
}
function spark(stock, day, change) {
  const prices = stock.closes.slice(day, day + 16);
  const low = Math.min(...prices),
    spread = Math.max(...prices) - low || 1;
  const path = prices
    .map((price, i) => `${i ? "L" : "M"}${i * 6} ${(29 - (26 * (price - low)) / spread).toFixed(1)}`)
    .join("");
  return `<svg class="spark ${change >= 0 ? "pos" : "neg"}" viewBox="0 0 90 32" aria-hidden="true">
    <path d="${path}L90 32H0Z" fill="currentColor" opacity=".07"/><path d="${path}" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
}
