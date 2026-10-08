# Early input assessment and truthful role progress

Base: `c905ea4`. The final commit containing this record identifies the candidate.

The [real-provider trial](2026-10-08-live-research-abstention.md) spent seven synthesis calls after all analyst inputs were already available, then withheld the recommendation. The graph now assesses those inputs at the analyst barrier. Insufficient inputs or unsafe effective requests go directly to the existing withheld Portfolio Manager decision; permitted inputs retain the full debate, trading and risk path. The Portfolio Manager still repeats the original assessment and rejects a changed frozen result before calling its model.

Original analyst reports remain available. CLI and desktop progress consume explicit node-start events and actual deliveries, rather than inferring that the next team has started. Completion omits pending roles that never ran. The existing research-office model displays absent roles as not participating; no new persisted status or wire schema is introduced. The checkpoint layout identity changes, so checkpoints from the previous graph layout cannot silently resume into different edges.

## Captured-input replay

The exact four analyst reports, evidence bundle and policy from the earlier real-provider trial were replayed through the new compiled graph. Analyst fixtures returned the captured prose; no new provider or model requests were made. Assertions established identical analyst reports, identical readiness and byte-identical final abstention text. The scripted synthesis model received zero calls, compared with seven observed synthesis calls in the original trial.

This is a functional call-elimination result, not a measured end-to-end latency improvement. The replay did not publish a real-provider report or memory bundle.

## Regression coverage

Compiled-graph tests cover insufficient inputs, permitted synthesis, unsafe effective requests and interruption after the input check. The permitted path executes all eight synthesis calls. Its checkpoint test resumes the remaining four roles without repeating the analyst or the completed research/trading roles, and retains validated output-format records. The insufficient-input path creates neither trading plans nor output-format records for skipped roles.

The desktop Python bridge tests cover abstention publication, retained evidence and memory, actual progress, and checkpoint recovery. They use scripted models and fictional inputs; they do not establish a real WebView rendering or native IPC result for this change. Office-model tests verify that bypassed roles remain inactive and that focus settles on the Portfolio Manager.

During migration, tests that injected a failure at the twelfth model call no longer reached that call on blocked inputs. General recovery tests now fail within the analyst stage. Output-format recovery tests interrupt the fixed input-check barrier, after every analyst completes; an intermediate call-count-based fixture proved dependent on parallel scheduling and was replaced. Resuming from this barrier requires zero repeated model calls. The new permitted-path test independently covers synthesis recovery. Direct-node tests supply a stream writer because they intentionally run outside a LangGraph execution context. Assertions about omitted output-format records now match roles that actually ran. Embedded callers cannot use a saved ready assessment to start synthesis without its original policy and evidence.

Local evidence is retained in `root-early-input-gate-20261008-1200` under the separate `evidenceloom-validation/desktop-acceptance-package` directory, including source fingerprints, original failed runs, focused regressions and the captured-input replay.

Validation results:

- Full Python initial run: 2,009 passed, 21 failed, one deselected and 75 subtests passed in 843.23 seconds. The failures were the obsolete call/role expectations and missing direct-node stream context described above.
- Final regression across all ten affected test modules: 134 passed in 91.41 seconds, including every initial failure, the additional missing-contract cases and both permitted and blocked recovery paths. This is a corrected focused rerun, not a second clean full-suite run.
- Research-office tests: 11 passed. Frontend TypeScript check and the changed test's ESLint check passed. Python Ruff and `git diff --check` passed.
- No frontend production module or native Rust code changed in this slice; no new native build or rendered-office validation is claimed.

Research accuracy, permitted live-provider publication, current native UI rendering and broader professional acceptance remain separate open work.
