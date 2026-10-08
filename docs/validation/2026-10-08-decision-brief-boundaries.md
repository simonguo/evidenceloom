# Preserve explicit decision qualifications across Markdown layouts

At `fcc22e2`, the decision excerpt selected headings at the summary's depth.
An explicit risk, next step, review condition, price target or horizon nested
inside a folded investment thesis could disappear from the default reading
view. A later rating could also be omitted, hiding a possible rating conflict.
Shallower headings and mixed setext/ATX headings had similar selection gaps.

The excerpt now checks that every explicitly recognized brief field and rating
within the selected decision scope is covered by the visible ranges. If a
nested field or later rating would be omitted, the reader receives the complete
report. Shallower brief headings are included, unknown shallower headings keep
the complete report, and overlapping visible ranges merge without duplicating
text. Mixed setext layouts use the complete report. Ordinary recognized brief
layouts continue to defer the separate supplement.

This is conservative display selection of existing text. It does not generate a
new summary, infer unlabelled risks, resolve conflicts, rewrite saved reports or
certify the research. Both current decisions and saved report previews use this
shared reading path. Selected manager sections remain scoped separately from
other roles' analysis, as before.

## Verification

New cases against the prior production implementation produced 17 failures and
21 passes. The candidate adds a further overlap/preservation control. All 222
decision-reading, saved-report and task-detail tests pass. Actual Markdown
renderer tests in English and Chinese require the nested risk, review condition,
conflicting rating and source link to be present without expanding anything.
Existing tests retain concise ordinary layouts and deferred full reasoning.

ESLint and the normal desktop frontend build, including type checking, pass in
the isolated checkout. The build proof verifies against current inputs/output;
all 343 frontend source files match the authoritative checkout. Proof SHA-256:
`d6503bb672ae417e1416155ddee6b41093c6ad401e9b4ee17114b48815537e53`.
Logs and proof metadata are retained locally in
`/private/var/folders/6p/hnp54csx5xb9nwgd2v5hvjdh0000gn/T/evidenceloom-recovery-validation-3hv5q3hn/artifacts-decision-brief-boundaries`.

Browser/app inventory remained empty with a native-pipe startup error. These DOM
checks do not establish live desktop visual acceptance. Ambiguous reports now
show more text by default, an intentional tradeoff to retain their explicitly
labelled qualifications. User data, settings, credentials and running application
processes were untouched.
