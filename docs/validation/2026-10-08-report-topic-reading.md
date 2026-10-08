# Read one research topic without rendering all analyst reports

The saved report still opens on the final decision. Under full analysis, Market, Sentiment, News and Fundamentals are now separate disclosures. Opening Market no longer assembles or parses the other three reports. Debate and trading-plan disclosures remain available. Export continues to use the complete grouped document, with its original headings and content.

The implementation changes reading-section preparation only. It preserves selected-version citation handling and disclosure state across report tools, and resets disclosures when changing versions. The [actual viewport screenshot](assets/2026-10-08-report-topics.jpg) shows the topic choices below the decision, without technical inspectors or test instrumentation.

## Actual browser observation

Chrome loaded the normal static build on an owned ephemeral localhost origin. An explicit fixture-loading button seeded one entirely fictional task with twelve saved versions. Each version has four analyst reports of roughly 20,100 characters each, each containing 100 headings/paragraphs/tables. Final decision text is the same short fictional demo conclusion across these versions. The serialized fixture is 1,128,681 bytes, SHA-256 `b37196633e13168b1b593c49aa1b448a719900fd9362bff8dcf68b9fffbd637b`.

An owned test server added an event timing display to HTML responses without editing the built files. It records elapsed time from the captured click/change event until the second `requestAnimationFrame` callback. Actions were performed through browser UI automation. Closing samples are excluded from the opening results below.

| Reading action | Three opening samples, ms |
| --- | --- |
| Baseline `a432291`: open the combined Analyst Reports group | 272.5, 236.9, 200.5 |
| Candidate: open Market Analysis independently | 65.7, 54.9, 48.9 |

The candidate DOM contained exactly 100 report tables and no news-report body after opening Market. The baseline group assembles all four analyst reports. This deliberately reduces work for the user's selected topic; it does not claim that rendering all four reports became faster.

Changing versions from v12 with Market expanded to v11, then v1 and v12, recorded 14.7, 6.1 and 5.8 ms with the same timer. On v11 the selected header matched, no analyst tables remained, and disclosures were closed. These version-switch observations have no baseline comparison and use identical short decision prose; they do not establish a general navigation speedup.

Measurements are three samples per opening variant on one Chrome session, baseline first, without thermal controls or a counterbalanced run order. A second animation-frame callback is not proof of completed GPU presentation or a formal interaction metric. These observations exclude native IPC, Tauri WebView and real providers. They are not a whole-application benchmark.

The final build was reloaded with instrumentation removed. The actual viewport shows all six supporting topic choices below the conclusion. No browser error-level console entries were recorded. The owned tab and server were closed afterward; no user task data or provider credentials were used.

## Verification

- 167 report/export/decision tests passed, including independent analyst body preparation, no closed-topic content in DOM, selected-version resets, reading-state retention across tools and exports containing grouped full reports.
- ESLint passed. The normal desktop frontend build passed its type check and its closed build proof verified against output and current inputs. All 334 frontend source files match the authoritative checkout.
- Final build proof SHA-256: `ace64474ec66f75fd480e32e4fb757c635dce0bf730493291b21c1a37cc7d004`.

Initial fixture generation used an incorrect output path and was corrected. Initial builds exposed a TypeScript `flatMap` inference error; an explicit reading-section result type corrected it. One failed build was accidentally invoked from the authoritative checkout; its compiler directory was isolated under its owned `src-tauri/target/desktop-frontend-build-*` metadata. Final verification used the separate checkout. A later test edit invalidated an earlier build's frozen input proof, so a new final build was generated and verified; the stale proof was not accepted.

Owned evidence root: `/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-role-reading`. It contains the fictional generator/data, instrumented server, baseline/candidate/version-switch timing text, build logs and `proof-verification.json`. Temporary artifacts may be removed by the environment. Active Three.js animation performance, broad native navigation workloads and professional research acceptance remain open.
