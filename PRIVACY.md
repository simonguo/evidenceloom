# Privacy and local data

Evidence Loom is local-first, not offline-only. It does not operate an Evidence Loom cloud account or telemetry service, but configured providers receive the data required to perform analysis.

## Data stored on the device

- Public settings, task metadata, reports, and logs are stored in the application data directory.
- The desktop app encrypts API keys with AES-256-GCM in its data directory. Desktop snapshot APIs omit API keys.
- Web-development mode retains API keys only in the current page session; localStorage contains public settings and task history without secret fields.
- Tracking plans, cached closing prices, manual portfolio weights, sector limits, notes and decision history are stored without encryption in a separate desktop SQLite record or in browser localStorage during web development. They are kept out of model prompts and report exports.

## Data sent to providers

Depending on configuration, Evidence Loom may send tickers, dates, prompts, retrieved market/news context, report fragments, and model instructions to LLM, market-data, and news providers. Provider billing, retention, training, geographic processing, and acceptable-use policies apply independently.

Price checks are off by default. Enabling them for a stock lets the desktop app request prices for that symbol and date from the chart data provider, including on launch after a missed check. These requests may incur data fees. Scheduled briefs never trigger paid model analysis. Choosing to rerun research uses the usual analysis providers.

Avoid entering account numbers, brokerage credentials, personal identifiers, confidential positions, or material non-public information.

## Threat model and limitations

The app generates a random encryption key and stores it in a local file separate from the encrypted database. Treat a backup containing both files as sensitive. Software with access to both files can decrypt the API keys. Reports and task logs may contain sensitive research context and are stored without encryption.

Evidence Loom does not intentionally collect analytics or crash reports. If that changes, it must be disclosed here before release and must be opt-in.

## Clearing data

Stopping tracking deletes that plan, its price history and its tracking note. Reports and journal entries remain. Deleting the source task stops price checks and leaves the plan and journal available. The in-app clear-data action removes task data, tracking plans, journal entries, settings and encrypted credentials. In Settings, **Move previous API key** requests access to a credential saved by an earlier version and tries to remove that entry after confirming the encrypted copy. Older system credential entries can also be managed through the operating system. Backups created by the operating system are outside Evidence Loom's control.
