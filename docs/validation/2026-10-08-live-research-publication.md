# Real-provider research publication and historical guidance

The real-provider run used source `c28ba6b23e1153b114b451690d035a0c4994f6f2`,
the authorized `deepseek-flash` model and four analysts on NVDA. Its research
date was 2026-10-07, the previous calendar date; execution was on 2026-10-08.
Cache, evidence and memory were isolated. Credentials were entered through a
non-echoing prompt, with tracing disabled, and were not saved in the runner.

## Observed outcome

The original process exited successfully after 48.568 seconds, with nine model
calls, fourteen callback-observed tool calls and 25,361 reported tokens
(20,113 input, 5,248 output). These are not total HTTP request or retry counts.
All four analyst reports arrived by 42.703 seconds. Input checks withheld a
directional recommendation, and no synthesis model calls followed. The final
rating was `REVIEW`. Publication through `record_decision` took 2.864 seconds.

Market data was retrieved, but historical availability at the research cutoff
could not be established; news, sentiment and fundamentals also had unresolved
inputs. This run exercises abstention, not a permitted final-model decision or
the newly added model-generated next actions. Its duration is not a controlled
speed comparison with the earlier run, which used a different research date
and different provider responses.

## Publication verification

A separate process reloaded and validated the saved evidence bundle, report
text snapshot, request identity, memory decision and final state log. The
attachments and report text matched across these independently read files;
the memory status was durable. Recomputing readiness from the saved evidence
and policy reproduced the original assessment. The final text's seven distinct
citations resolved to captured records. No model or tool callback remained active
at completion.

This closes the core publication omission in the [earlier live run](2026-10-08-live-research-abstention.md).
It does not prove desktop SQL saved-version publication, semantic correctness
of every analyst claim, predictive value or analyst acceptance.

## Product correction

The original next step merely asked the reader to resolve gaps and retry. The
historical abstention brief now explains the prerequisite: obtain sources whose
publication times establish their availability at the chosen date. Readers
seeking a current assessment are directed to create a new analysis dated today,
while explicitly retaining the need to resolve other missing inputs. Required
failed checks trigger this guidance; optional or passed checks do not. Existing
published reports and input checks are unchanged.

Offline rendering of this run's original assessment verified the new guidance,
unchanged reason/citation section and preserved `REVIEW` result. The original
publication was not rewritten. All 54 focused regression tests pass, covering
both languages, nonblocking checks, early abstention, readiness and decision
briefs. Ruff and the whitespace check also pass.

Local evidence: `root-live-publication-20261008-c28ba6b` in the separate
`evidenceloom-validation/desktop-acceptance-package` directory, including the
runner, original reports, timings, persisted artifacts, independent audit and
separate candidate guidance replay.
