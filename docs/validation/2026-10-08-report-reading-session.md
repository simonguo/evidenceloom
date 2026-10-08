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
