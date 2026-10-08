# Preserve reading state through report tools

Opening a saved report's tools replaces the reading DOM. Previously, returning to the report collapsed the full reasoning and every expanded analyst group. Readers had to reopen the sections they were inspecting.

The history panel now retains only the disclosure keys for its current report. Returning from its tools restores the full reasoning and opened groups. Report text still unmounts while tools are active; unopened groups are still not assembled or parsed. Switching version, replacing its report object, changing task or unmounting the panel clears this session. It does not persist to disk, retain scroll position or preserve state across leaving the history tab. Current-task decision reading remains uncontrolled and keeps its existing behavior.

## Verification

- 194 report/export, decision-reading and task-detail cases passed. New English and Chinese component interactions open full reasoning and analyst reports, enter comparison tools, verify the reading body and text are absent, return and verify the disclosures and keyboard focus, then switch versions/tasks and verify reset. Saved inputs remain byte-identical and no export is triggered.
- The existing lazy-content test still verifies that folded groups are not assembled until opened, and version changes do not reveal previous content.
- Type checking and ESLint passed. An initial optional-state type error was corrected before the final checks. `git diff --check` passed.
- A normal desktop frontend build completed in the isolated `saved-report-acceptance` checkout. The proof verifier passed. SHA-256 comparisons confirmed that all 330 frontend source files matched the authoritative checkout. The authoritative development build output and user processes were untouched.

Local validation receipt: `evidenceloom-validation/desktop-acceptance-package/root-reading-session-20261008-2e37ae0/validation.json`. Build proof: `saved-report-acceptance/src-tauri/target/desktop-frontend-build-c739ab46f0f2594c674ea83d19d1b61a/frontend-evidence-c9ea91b5a72c931fa451d0fdf82a9dcb/frontend-proof-1.json`.

Browser inventory was retried this turn and again failed with `Unable to load browser request-header policy`. No browser interaction, visual, frame-time or navigation-latency acceptance is claimed. This addresses a specific interruption in report reading; the broader visual and performance objectives remain open.

## Follow-up: keep saved-report reading choices across task views

Switching from report history to Decision or Research unmounted the report panel and its reading preferences. The selected report ID survived, but opened research chapters and full decision reasoning returned folded.

The task page now owns the small reading session outside the lazy view subtree. The report panel reuses that session when it has the same selected report object. Standalone report panels continue to own their own session. A shared lightweight selector gives the page and export hook the same selected/latest-version fallback without loading or preparing report content.

Preferences are scoped to the task incarnation and selected report object. Switching versions or recreating the same task ID resets them. Generation-bound callbacks ignore queued events from a version already left, including after switching away and back to the same version object. This state is local to the open task page; it is not persisted in the report or global storage.

### Verification

- A real task-page integration test opens market research and full reasoning, switches through Decision and Research, and requires both choices to remain open on returning to history. It also requires the original report node to be disconnected, report body text absent from inactive views, and unopened news content absent after returning. Version changes reset the preferences and leave the source task unchanged.
- Another page regression recreates a task while reusing its report objects and requires folded preferences for the new incarnation. Focused session tests cover nested remounts and stale events after version roundtrips/task recreation.
- The new navigation regression fails against the three relevant production files from `c39bbc7`: the returned full-analysis disclosure is closed. All candidate files were restored and byte-checked before building.
- All 204 related report-export, task-detail and decision-reading tests passed. ESLint and the normal desktop frontend build passed, including type checking. The proof verified against current inputs/output, and all 338 frontend source files match the authoritative checkout. Proof SHA-256: `2d7a23eb24eb4f622e001c3083a707269874933caa7a06fecb8c8c4cecfd40e6`.

The computer-use inventory returned no available browsers/apps and a native-pipe startup error. These are DOM/state regressions, not real WebView or screen-reader acceptance. Scroll position was not changed or verified by this slice. No rendered report DOM is kept merely to preserve preferences; reopening still renders its selected expanded content. No latency measurement or broader performance improvement is claimed.

Local logs and proof: `/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-reading-session`. User data, credentials, settings and running application processes were unchanged. The broader product objective remains open.
