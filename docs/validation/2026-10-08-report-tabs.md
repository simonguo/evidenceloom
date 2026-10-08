# Keyboard navigation for decision-first reports

The decision, research, saved-report history and chart views now form a named tab list with associated panels. Left/Right wraps focus, Home/End selects the first/last focus target, and Enter/Space opens the focused view. Moving focus alone does not switch the view or activate its lazy content. Leaving the tab list restores its selected tab as the keyboard entry point. Panel content remains focusable for reading.

Manual activation follows the [WAI Tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) for views that can require loading. The technical view remains available from the extra-actions menu; it receives a temporary selected tab while open, which disappears on returning to a normal research view. Settings controls are unchanged.

## Verification

- All 37 tests across the five task-detail suites and the new tab component suite passed. Cases cover tab/panel associations, focus wrapping, manual activation, key repeats, modifier/browser keys, leaving the tab list, and external selection changes. Page integration verifies that keyboard navigation does not mount history until activation and that technical-view return restores decision focus. Existing history selection and chart navigation regressions also passed.
- ESLint and the normal desktop frontend build passed, including type checking. Build proof verification passed against exported output and its frozen inputs. All 336 frontend source files, including the two new files, match the authoritative checkout.
- Proof SHA-256: `34892e3ffc9f41a93a6ab9c710c945bf8f281e95736c1ecc02db2b785733cbd0`.

Tests dispatch DOM keyboard events in jsdom; they do not prove physical-key default behavior or screen-reader announcements. The computer-use inventory returned no available browsers/apps and a native-pipe startup error, so actual browser, native WebView, visual focus and assistive-technology acceptance remain open. No user tasks, settings, credentials or application processes were changed. The wider professional-product objective remains open.

Build/lint logs and proof details are in the owned local directory `/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-report-tabs`.
