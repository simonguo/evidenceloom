# Evidence Loom website

The [product site](https://guoxiaoming.com/evidenceloom/) is a static, bilingual page. Only `website/` is published. The site ships its own assets and needs no build step or API keys. The hosting provider may add a Cloudflare performance beacon to the served page. The browser selects the initial language and stores a manual choice locally. The five city clocks use the visitor's device time and local time zone rules. Manrope is bundled under the [SIL Open Font License](../website/media/manrope-OFL.txt).

## Artwork and examples

The flying owl over the city and the mountain observatory are original illustrations generated for Evidence Loom with OpenAI ImageGen. Their fine gold lines echo the threads in the app icon. Serve the narrower owl crop at widths up to 720 pixels. The animated thread pauses off screen, and the site respects the reduced motion preference. The tour starts automatically only when a visitor chooses to watch it with motion enabled.

The interactive EVDM.TEST timeline adapts three **fictional** reports from [the follow-up scenarios](follow-up/scenarios.js). Each date shows only prices available by that date, with the same scale across the series. The rating comes from the selected report. The page never fetches quotes or starts a model run. Screenshots use the offline example or a simulated research session. Never capture a real portfolio, API key or provider response for the tour.

## Preview and test

From the repository root, run the following commands and open the loopback address printed by the server.

```sh
node --check website/app.js
node --test scripts/tests/website.test.mjs
python3 -m http.server 32180 --bind 127.0.0.1 --directory website
```

To verify file sizes as well as links, run the test with `RELEASE_METADATA` pointing at the JSON returned by the GitHub API for the public release. The site displays decimal MB rounded to one decimal place. The test pairs each package with its CPU label and checks the version, upload status and size.

The [Pages workflow](../.github/workflows/website.yml) checks the production links against the public release metadata before publishing site changes from the default branch. It can also be triggered manually.

## Refresh a release

1. Verify the new tag, architecture, sizes and download links on GitHub Releases. Keep draft assets private. Show unsigned builds on their release page with an explicit warning.
2. Update the release tag in the Pages workflow, the site test, both language versions of the page and the two README files.
3. Use only fictional data for screenshots. Keep the development preview label until the corresponding features ship.
4. Check both languages, the download section and the guided tour at desktop and mobile sizes. Confirm the deployed installers match the release checksums.
