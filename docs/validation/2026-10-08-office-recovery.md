# Research office graphics recovery

The 3D office now contains errors during setup, role updates, resizing and frame drawing. A failed scene releases its canvas, frame loop and observers, then shows a compact message with an explicit retry action. The role list remains available outside the scene. Retrying creates a fresh renderer using the latest role state; old callbacks cannot affect it. Keyboard focus stays on a failed retry and moves to the office group after recovery.

Scene construction also releases already allocated graphics resources if setup throws before returning a handle. Cleanup continues after individual resource disposal errors and is idempotent. This cannot guarantee recovery from every graphics driver failure.

## Validation

- Targeted office and office-route suite: **8 files, 39 tests passed**. Eleven new cases cover update/resize/paint/frame failures, retry in both languages, late callbacks, Strict Mode setup replay, partial scene construction and disposal errors.
- ESLint passed.
- Normal desktop frontend production build, including type checking, passed in the isolated validation checkout. No production checks were disabled.
- Build proof verified against the generated frontend output; all **346 frontend source/test files** matched the authoritative checkout byte for byte.
- Proof SHA-256: `e47c5625179f4c5003e25fa7c90ff65404187f6dded6c8775dbc882b639fb02e`.

Artifacts are under the session-owned `evidenceloom-recovery-validation-3hv5q3hn/artifacts-office-recovery` directory. Tests use controlled renderer failures; the factory tests retain real Three.js geometry and materials with a mocked WebGL renderer.

The computer-use inventory returned no apps or browsers and reported native pipe startup failure. Actual desktop/WebView/GPU retry behavior and visual layout were therefore not verified in this pass. No user task data, model credentials, or running client processes were modified.
