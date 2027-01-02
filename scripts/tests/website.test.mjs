import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

const root = new URL("../../website/", import.meta.url);
const html = readFileSync(new URL("index.html", root), "utf8");
const links = [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);
const tag = "v0.1.0-beta.12";
const releases = "https://github.com/simonguo/evidenceloom/releases/";

test("navigation targets and all localized tour assets exist", () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const href of links.filter((link) => link.startsWith("#"))) {
    assert.ok(ids.includes(href.slice(1)), href);
  }
  const assets = [...html.matchAll(/(?:href|src|srcset)="(media\/[^"]+|style\.css|app\.js)"/g)].map(
    ([, asset]) => asset,
  );
  assert.ok(assets.includes("media/nightwatch-small.webp"));
  const steps = [...html.matchAll(/data-image="([^"]+)"/g)].map(([, name]) => name);
  assert.deepEqual(steps, ["workspace", "office-progress", "report", "tracking"]);
  for (const name of steps) {
    for (const lang of ["zh", "en"]) assets.push("media/" + name + "-" + lang + ".webp");
  }
  for (const asset of assets) assert.ok(statSync(new URL(asset, root)).size > 0, asset);
});

test("the case study distinguishes fictional reports from price movements", () => {
  const choices = [...html.matchAll(/data-day="(\d+)"/g)].map(([, value]) => Number(value));
  assert.deepEqual(choices, [0, 1, 2]);
  assert.match(html, /EVDM\.TEST/);
  assert.match(html, /虚构示例/);
  assert.match(html, /Fictional example/);
  for (const id of ["rating", "close", "source", "fact", "trace", "area", "cursor", "point"]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
});

test("only public Mac packages link directly to installers", () => {
  const files = links.filter((link) => /\.(exe|dmg|msi|zip)$/i.test(link));
  assert.equal(files.length, 2);
  assert.ok(links.includes(releases + "tag/" + tag));
  assert.match(html, /Unsigned test build/);
  assert.match(html, /未签名测试版/);
  const release = process.env.RELEASE_METADATA
    ? JSON.parse(readFileSync(process.env.RELEASE_METADATA, "utf8"))
    : null;
  if (release) {
    assert.equal(release.draft, false);
    assert.equal(release.tag_name, tag);
  }
  for (const [arch, label] of [
    ["aarch64", "Apple Silicon"],
    ["x64", "Intel"],
  ]) {
    const file = `${releases}download/${tag}/Evidence.Loom_${tag.slice(1)}_${arch}.dmg`;
    assert.ok(files.includes(file), file);
    const start = html.indexOf(`href="${file}"`);
    const entry = html.slice(start, html.indexOf("</a", start));
    assert.ok(entry.includes("macOS · " + label), file);
    if (release) {
      const asset = release.assets.find((a) => a.browser_download_url === file);
      assert.ok(asset && asset.state === "uploaded" && asset.size > 0, file);
      const size = (asset.size / 1_000_000).toFixed(1);
      assert.ok(entry.includes(`${tag} · DMG · ${size} MB`), `Incorrect version or size for ${label}`);
    }
  }
});
