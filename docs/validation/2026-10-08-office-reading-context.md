# Stable research-office reading and scene lifetime

Base: `38047c1`. The commit containing this record identifies the candidate.

The office previously recomputed its default task from whichever task was running. When that task completed and the queue advanced, the page could replace the task and close its role report. Every explicit task change also remounted the office subtree, recreating its scene and resetting list/motion choices.

The initial hydrated selection now favors active work, then work needing confirmation, then the newest available task. That selection remains fixed while the task exists. The user can change it explicitly; deletion chooses another available task. Options include the current status to distinguish otherwise similar entries.

The office component and its scene remain mounted during task changes. Every task uses the same fixed twelve workstations, and the existing update path applies its actual role states. List mode and the explicit motion preference survive task switches within the office page. Role pinning and open reports belong to the task's ID, creation timestamp and runtime identity: switching or recreating the task closes its previous report and restores role-following. Returning to the earlier task does not reopen the closed report.

## Validation

- Twelve page integration cases cover completion/queue advance while reading, explicit changes, deletion/empty state, hydration, starting/stopping/unconfirmed work, status labels, scene-subtree lifetime, display preferences and recreated task identity. Existing office lifecycle/progress tests also pass. Tests mock the Three.js view and drawer contents; they establish React behavior rather than rendered geometry or GPU timing.
- Restoring the two original page/office modules makes all three selected negative controls fail: task replacement, scene remounting and loss of pause preference. The candidate passes those controls.
- Complete frontend suite: 1,048 passed, 11 explicitly skipped. TypeScript, ESLint and `git diff --check` pass.
- A normal desktop frontend build passes. Its independently verified proof SHA-256 is `f9efb07be003804bbeb9ed90d4421c20f249eefe45480a18ff57f62065a20a56`. Every frontend source file in the isolated validation checkout matches the authoritative checkout.

Evidence is retained in `root-office-selection-20261008-1240` under the separate `evidenceloom-validation/desktop-acceptance-package` directory. Browser inventory still fails with `Unable to load browser request-header policy`. The native isolation configuration was inspected, but no new native application or visual inspection was run for this slice. Actual 3D appearance, GPU frame rate and desktop task-switch interaction remain open; a successful frontend build does not establish them.
