# Keep working-role animation on its intended timeline

The office frame loop limited animation by comparing each callback with the last actual draw. Callback delays and timestamp rounding then accumulated into the next interval. With a 60 Hz callback timeline rounded to 0.1 ms, the previous implementation rendered every 50 ms instead of approximately every 33.3 ms.

The loop now maintains the next scheduled draw deadline, with 0.1 ms tolerance for rounded timestamps. Late callbacks skip expired deadlines without a catch-up burst. Invalidation still draws immediately, and static/hidden/disposed scenes retain their existing scheduling behavior. Animation uses the actual callback timestamp.

## Controlled timing evidence

The added 60 Hz, 120 Hz and delayed-callback regressions all fail against `b30f319`. They pass with this change. Each regular cadence test spans ten simulated seconds and requires one outstanding callback, 301 draws including the initial frame, and frame gaps between 33.2 and 33.5 ms. The delayed-callback case requires a single draw after a one-second stall, no immediate catch-up frame, and immediate visibility recovery.

A separate deterministic driver runs both source versions against five callback timelines. [Raw results and source hashes](2026-10-08-office-cadence.json) are committed with this record.

| Callback timeline | Previous draws / simulated second | Candidate draws / simulated second |
| --- | ---: | ---: |
| 24 Hz | 24.00 | 24.00 |
| 59.94 Hz | 25.00 | 29.97 |
| 60 Hz | 20.00 | 30.00 |
| 120 Hz | 26.64 | 30.00 |
| 144 Hz | 28.80 | 30.00 |

These are injected timestamps, not measured display or GPU performance. At 60 and 120 Hz, candidate gaps are 33.3–33.4 ms. At 144 Hz, the cadence necessarily spans different numbers of display callbacks. All runs leave zero callbacks after disposal.

## Verification and limits

- Eighteen office/component/acceptance-inspector tests passed. The React scene lifecycle test now explicitly hides the document, verifies no drawing while hidden, and checks immediate animation on return. Existing cases cover user pause, task stop, reduced motion, intersection visibility, Strict Mode, lost contexts and renderer disposal. Renderer calls in these component tests are mocked.
- ESLint and the normal frontend build passed, including type checking. The closed build proof verified against current inputs and exported output. All 334 frontend source files match the authoritative checkout.
- Final proof SHA-256: `7837a62c54fee316b9773446abd285ff55f176acc3817370bc52e8d2eea80adf`.

An owned Vite harness was prepared with the actual Three.js scene, four fictional working analysts and eight waiting roles, plus baseline/candidate frame loops. The browser connection was unavailable; two inventories returned no browsers. The harness was not exercised and provides no visual or WebGL performance evidence. Its owned server was stopped, with terminal exit 143 confirmed. No user application, settings, task data or credentials were modified.

The local evidence directory is `/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-office-cadence`. It holds the frozen baseline loop, deterministic driver, results, unexecuted browser harness, build/lint logs and proof verification. Actual CPU submission time, GPU presentation, visual motion smoothness and native desktop behavior remain unverified for this change. The professional product objective remains open.
