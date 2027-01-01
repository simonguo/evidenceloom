# Evidence Loom frontend

The frontend is a Next.js 15 static-export application used in two modes:

- Web development: Next.js API routes launch the local Python runner.
- Tauri desktop: restricted IPC launches the packaged `evidenceloom-runner` sidecar.

## Commands

```bash
npm ci
npm run dev          # http://127.0.0.1:31741
npm run lint
npm run typecheck
npm test
npm run build
npm run build:tauri
npm run tauri:dev
```

npm is the only supported frontend package manager; `package-lock.json` is authoritative.

## Languages and live progress

The header switches the saved `systemLanguage` between `zh` and `en` after the workspace loads. `AppShell` updates the document language. New drafts follow the current language until the user edits `outputLanguage`. Keep existing task inputs, report text and evidence unchanged when translating controls.

The offline sample uses a distinct run ID and evidence bundle for each translation. After editing `src/features/report-export/fixtures/demo-conclusions.json`, run `uv run python scripts/generate_demo_memory.py` from the repository root and include the regenerated fixture. Existing demo tasks keep their original identities.

`src/app/tasks/detail/LiveAnalysisProgress.tsx` reads the task's display status, confirmed role states and last update time. Only the clock ticks once a second. It stops when the page is hidden. The 60-second warning leaves the task state unchanged. The stage tracker and activity icon respect reduced motion.

Run `npm test -- src/app/tasks/detail src/app/tasks/new src/features/report-export/fixtures src/components/task-center/desktop-analysis-recovery.test.ts` to exercise the main language and progress transitions.

## Persistence and secrets

Public settings and task history may be stored in localStorage in web-development mode. `apiKey` and `alphaVantageApiKey` are always removed before persistence.

In Tauri, public settings and tasks use SQLite. Dedicated Tauri commands encrypt API keys in the application data directory. Snapshot, analysis, diagnostics, chart, and resolver payloads never return or transmit stored secret values to the WebView.

## Structure

- `src/app`: route-level orchestration and local API routes
- `src/components/task-center`: task-center shell and reusable UI
- `src/features/persistence`: local storage, migration, and secret stripping
- `src/features/settings`: settings-specific presentation
- `src/lib/runtime.ts`: web/Tauri transport adapters
- `server`: Python runner and PyInstaller specification

See [SIDECAR.md](SIDECAR.md) and [DESKTOP_DISTRIBUTION.md](DESKTOP_DISTRIBUTION.md) for packaging and release requirements.
