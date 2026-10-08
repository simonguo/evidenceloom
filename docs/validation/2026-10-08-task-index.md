# Task snapshot indexing

The task-center provider previously parsed both timestamps on every sort comparison and linearly scanned its task array for every `getTask` request. It now derives a date-sorted list and ID map together for each React task-array snapshot. Each timestamp is parsed once. The index returns original task objects, preserves first-match lookup for duplicate IDs, and is replaced when the task array changes. It is a read projection, not persistence or execution authority.

Existing timestamp comparison semantics are preserved, including equal timestamps, timezone offsets and unparseable dates. Input arrays are not sorted in place. Mutation handlers still use their existing task ownership and persistence checks.

## Bounded measurement

An owned Node 22 benchmark imports the candidate `buildTaskIndex` directly. The baseline uses the previous provider's sort and linear-find expressions. Fictional metadata-only tasks start in deterministic mixed date order; each iteration replaces one updated task. Both methods receive the same snapshot, alternate execution order, sort and perform twenty spread-out ID lookups. Sorted identities and lookup results must match. Two warmup iterations are excluded; twelve samples per method are retained.

| Fictional tasks | Baseline median | Candidate median |
| ---: | ---: | ---: |
| 1,000 | 1.619 ms | 0.223 ms |
| 10,000 | 22.438 ms | 2.549 ms |

These measurements include index construction in the candidate. They exclude React rendering, reports, storage, startup, WebView/GPU and interaction latency. The benchmark emitted Node's module-type autodetection warning while importing the TypeScript module before measurement; application package settings were not changed to suppress it.

## Validation

- Task-center, workspace, task-detail and office-route suites: **28 files, 229 tests passed**, including the provider's existing recovery, deletion and mutation-fence checks.
- New selector cases verify original ordering, one date parse per task, preserved object identities, first-match duplicate behavior, replaced/deleted task lookups and independence of prior snapshot indexes.
- ESLint and the normal desktop frontend production build, including type checking, passed in the isolated checkout.
- Production build proof verified; all **357 frontend source/test files** matched the authoritative checkout byte for byte.
- Proof SHA-256: `a25a3a5ab7308db9ff92a8a0183d6b8ddcd3b345d21adceee49ba1d6bb3f35a2`.

The benchmark script, raw samples, test/build logs and proof summary are in the session-owned `evidenceloom-recovery-validation-3hv5q3hn/artifacts-task-index` directory. No user data or running client was changed. Real desktop performance and the wider professional-product acceptance criteria remain unverified.
