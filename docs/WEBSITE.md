# Evidence Loom website

The [product site](https://guoxiaoming.com/evidenceloom/) is a static, bilingual page. Only `website/` is published. The site ships its own assets and needs no build step or API keys. The hosting provider may add a Cloudflare performance beacon to the served page. The browser selects the initial language and stores a manual choice locally. The world clocks use the visitor's device time. The engraved bull and bear are original artwork created for this project. Manrope is bundled under the [SIL Open Font License](../website/media/manrope-OFL.txt).

## Preview and test

From the repository root, run the following commands and open the loopback address printed by the server.

```sh
node --check website/app.js
node --test scripts/tests/website.test.mjs
python3 -m http.server 32180 --bind 127.0.0.1 --directory website
```

The [Pages workflow](../.github/workflows/website.yml) checks the production links against the public release metadata before publishing site changes from the default branch. It can also be triggered manually.

## Refresh a release

1. Verify the new tag, architecture, sizes and download links on GitHub Releases. Keep draft assets private. Show unsigned builds on their release page with an explicit warning.
2. Update the release tag in the Pages workflow, the site test, both language versions of the page and the two README files.
3. Use only fictional data for screenshots. Keep the development preview label until the corresponding features ship.
4. Check both languages, the download section and the guided tour at desktop and mobile sizes. Confirm the deployed installers match the release checksums.
