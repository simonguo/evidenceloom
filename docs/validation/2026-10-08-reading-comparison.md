# Compare the report currently being read

At `48d7a21`, opening comparison while reading v2 of four reports defaulted to
v3/v4. Comparison did not receive the reading selection. The reader could enter
a comparison unrelated to the report they had just inspected.

Saved report headers now offer a direct Compare reports button when more than
one version exists. Comparison starts with the reading version as target and
its nearest preceding saved version as baseline, ordered by saved version number.
For the oldest version, the nearest newer version is the other side; the two
selectors and cards identify their actual dates/versions. No prior report is
invented. The existing menu entry and standalone comparison remain available.

Changing the reading selection resets comparison to that report's default pair.
Manual comparison choices survive unrelated updates and newly arriving versions.
Export remains bound to the reading selection, independently of either comparison
selector. All compared text remains saved history, never arriving live task prose.

## Validation

An actual ReportVersionsPanel integration regression against the previous
production source shows target v4 when v2 is being read. That baseline run also
exposed two existing tests relying on the lazy comparison module not yet being
loaded: once loaded, comparison legitimately includes saved report text. Those
tests now assert that the reading preview and its disclosure controls are
unmounted, rather than prohibiting the comparison from showing its own text.
The initial baseline had three failures and fifteen passes, including those two
test issues, and async-act warnings. The new test now awaits the actual module
inside act. An intermediate candidate additionally failed an old expectation
that explicitly required comparison to ignore reading-selection changes; that
expectation now matches the new product behavior while retaining export checks.

All 172 report-export and task-detail tests pass in the final run. Coverage
includes reading v2, independently selecting comparison sides, arrival of v5,
changing the reading selection to v3 and v1, retaining selector focus, direct
entry in English/Chinese, return-to-reading focus, and unchanged saved data.
Existing duplicate-ID, unavailable metadata, independent export and same-version
comparison cases remain passing.

ESLint and the normal desktop frontend build, including type checking, pass in
the isolated checkout. The build proof verifies against current inputs/output;
all 343 frontend source files match the authoritative checkout. Proof SHA-256:
`a3caacb688b4b67edcd63d425753a3c94a221c4ddaae8b98936295a09d4e49ec`.
Logs and proof metadata are retained in
`/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-reading-comparison`.

Browser/app inventory remained empty with a native-pipe startup error. Native
visual/interaction acceptance is still open. This does not add generated change
explanations or infer why a rating changed. User data, settings, credentials and
running application processes were untouched.
