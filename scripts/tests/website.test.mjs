import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

const root = new URL("../../website/", import.meta.url);
const html = readFileSync(new URL("index.html", root), "utf8");
const links = [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);

test("navigation targets and all localized tour assets exist", () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const href of links.filter((link) => link.startsWith("#"))) {
    assert.ok(ids.includes(href.slice(1)), href);
  }
  const assets = [...html.matchAll(/(?:href|src)="(media\/[^"]+|style.css|app.js)"/g)].map(
    ([, asset]) => asset,
  );
  const steps = [...html.matchAll(/data-image="([^"]+)"/g)];
  assert.equal(steps.length, 3);
  for (const [, name] of steps) {
    for (const lang of ["zh", "en"]) assets.push("media/" + name + "-" + lang + ".webp");
  }
  for (const asset of assets) assert.ok(statSync(new URL(asset, root)).size > 0, asset);
});

test("only public Mac packages link directly to installers", () => {
  const files = links.filter((link) => /\.(exe|dmg|msi|zip)$/i.test(link));
  assert.equal(files.length, 2);
  const base = "https://github.com/simonguo/evidenceloom/releases/download/";
  for (const arch of ["aarch64", "x64"]) {
    const file = base + "v0.1.0-beta.10/Evidence.Loom_0.1.0-beta.10_" + arch + ".dmg";
    assert.ok(files.includes(file));
  }
  if (process.env.RELEASE_METADATA) {
    const release = JSON.parse(readFileSync(process.env.RELEASE_METADATA, "utf8"));
    assert.equal(release.draft, false);
    for (const file of files)
      assert.ok(
        release.assets.some((a) => a.browser_download_url === file && a.state === "uploaded" && a.size > 0),
        file,
      );
  }
});
