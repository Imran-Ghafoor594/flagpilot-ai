# FlagPilot AI

[![Hosted acceptance on main](https://github.com/GITHUB_OWNER/flagpilot-ai/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/GITHUB_OWNER/flagpilot-ai/actions/workflows/ci.yml)

**No local Docker required for acceptance.** Push the source to your public GitHub repository to run the complete Docker scenario on a standard hosted Ubuntu runner. See the [publication, workflow and Codespaces recording guide](docs/github-release.md). The badge uses the publishing account configured in that guide.

A local release-safety workspace for self-hosted Flagsmith. Compare environments, capture a working checkout configuration, investigate a failed request and restore selected defaults with a human approval and a fresh verification read.

## Architecture

```mermaid
flowchart TD
  Operator --> Dashboard
  Operator --> CLI
  Dashboard --> Core
  CLI --> Core
  Poller --> Core
  Core --> SQLite
  Core --> ManagementAPI[Flagsmith Management API]
  Checkout --> SDK[Flagsmith Node SDK]
  SDK --> Flagsmith
  ManagementAPI --> Flagsmith
  Flagsmith --> PostgreSQL
  Checkout --> SQLite
```

The management client resolves a named project and environment, follows validated pagination and joins feature definitions to default state records. Checkout uses remote identity evaluation against the same local instance. All displayed telemetry comes from executed requests or polling. [Verified upstream contract](docs/upstream.md)

## Start a local installation

Requires Node 24.12+, npm, Docker Engine with Compose v2, and free loopback ports 8000, 3000 and 3001. Run all commands from this directory. The first install downloads dependencies and container images.

```sh
docker version
docker compose version
npm ci
node scripts/init.mjs
docker compose config --quiet
docker compose up -d --wait
```

These commands work in a POSIX shell or PowerShell. On macOS and Windows, start Docker Desktop and select Linux containers. On Linux, start Docker Engine with the Compose v2 plugin and use an account permitted to access that daemon. Confirm that `docker version` shows a **Server** section. Node and npm run on the host. Windows and macOS were not exercised in the release environment. Run the init command only for the first installation. It refuses to overwrite existing credentials. On subsequent starts, reuse the private .env and run `docker compose up -d --wait`.

If startup fails, run `docker compose ps -a` and `docker compose logs --tail 100 migrate flagsmith`. Check that port 8000 is free and the database password still matches the original volume. A daemon-socket error requires a working local engine and a permitted Docker context. The release acceptance procedure is in [SUBMISSION_READINESS.md](SUBMISSION_READINESS.md).

Open http://localhost:8000 and complete **Get Started**. Create a project named **FlagPilot Demo**. Under **Organisation Settings → API Access**, create an organisation API key. Edit the generated private .env file and set FLAGSMITH_MANAGEMENT_KEY to that key. For the recovery demo, explicitly set FLAGPILOT_WRITES=true. The initial setting is read-only for changes to upstream feature states.

```sh
node --env-file=.env scripts/seed.ts --confirm
node --env-file=.env scripts/demo-key.ts
node --env-file=.env scripts/development-drift.ts --confirm
npm run cli -- health
```

The seed reuses matching environments and feature definitions and creates missing ones. It leaves existing state values in place. The development drift command enables experimental checkout in Development. The demo-key command writes the Demo Production evaluation key into the private environment file.

Launch these three processes in separate terminals:

```sh
npm run dev
npm run demo
npm run poll
```

Open http://127.0.0.1:3000 and connect with FLAGPILOT_TOKEN. Open http://127.0.0.1:3001 for checkout. Use the same host spelling when accessing the application to preserve origin checks.

## Reproduce an incident

1. In Environment comparison, select Development and compare with Demo Production. Inspect experimental_checkout and acknowledge the intentional difference.
2. Submit a stable demo order. Confirm both Demo Production flags are off before beginning the incident.
3. Run the command below. It captures the working configuration and prints its snapshot ID before enabling the two local flags.
4. Submit another order. The experimental checkout returns HTTP 503 with a labeled injected failure. Give the poller ten seconds to observe the flag transition. Inspect the request and configuration evidence in Incident timeline.
5. In Rollback review select the snapshot from step 3 and both flags. Review the before and after values, then confirm. Each write is verified independently. Retry checkout and inspect the new successful request.

```sh
node --env-file=.env scripts/scenario.ts --confirm
```

The failure injector runs only on the experimental path. A disabled experimental flag uses stable checkout even when the injector is enabled. All identities and orders in this demo are synthetic.

## Screenshots from the live workflow

![FlagPilot overview after a local checkout incident](docs/overview.png)

![Human review of the two selected flag restores](docs/review.png)

## Operator tools

| View | Behavior |
|---|---|
| Overview | Actual flag and snapshot counts, recent observations, recorded latency in milliseconds |
| Environment comparison | Search by name, filter differences, acknowledge the exact pair and configuration |
| Flag history | Compare two immutable snapshots from one environment |
| Snapshots | Capture normalized, timestamped defaults with a SHA-256 integrity checksum |
| Release firewall | Explain production transitions, configured risky activations and expired flags |
| Rollback review | Preview changes, approve within five minutes, capture pre-write evidence, verify each write |
| Incident timeline | Browse observed changes, request outcomes, latency and approval evidence |
| Connection settings | Probe management access and evaluate a selected demo identity using the official SDK |

Diff rules compare presence, enabled state, typed value, type, tag IDs and write eligibility. Acknowledgements are scoped to the ordered pair and fingerprint. Scores are heuristic: production change +30, configured sensitive activation +45, expired flag +25. Review the reason and suggested action for each. The poller records changes between observations and can miss intermediate toggles. Timestamp proximity alone cannot establish causality.

## CLI

```sh
npm run cli -- --help
npm run cli -- flags Development --json
npm run cli -- diff Development Staging
npm run cli -- snapshot "Demo Production" --confirm
npm run cli -- snapshots "Demo Production"
npm run cli -- history "Demo Production"
npm run cli -- preview "Demo Production" SNAPSHOT_UUID experimental_checkout
npm run cli -- compare Staging FIRST_UUID SECOND_UUID
npm run cli -- impact Staging demo-member
```

Use npm's --silent option for machine-readable stdout. Exit status 0 indicates success, 1 an operational failure and 2 a command usage error. The CLI operates as the local OS user with access to the private credentials. Confirm upstream recovery from the authenticated dashboard.

## Configuration and security

| Variable | Purpose |
|---|---|
| FLAGSMITH_MANAGEMENT_KEY | Organisation management token for this isolated Flagsmith |
| FLAGSMITH_PROJECT | Exact unique project name |
| FLAGPILOT_TOKEN / FLAGPILOT_OPERATOR | Generated operator secret and audit identity |
| FLAGPILOT_WRITES | Explicit enablement for recovery and local demo transitions |
| FLAGPILOT_FLAGS | Comma-separated names of public, nonsecret configuration to track |
| FLAGPILOT_RISKY_FLAGS | Comma-separated names whose activation is sensitive |
| FLAGPILOT_EXPIRY | JSON object mapping a feature name to an ISO date |
| FLAGPILOT_DB | Persistent local SQLite path, default data/flagpilot.sqlite |
| FLAGPILOT_DEMO_KEY | Environment SDK key set by demo-key.ts |

The upstream origin is fixed to loopback. Operator tokens stay in browser memory, and management credentials stay server-side. See [SECURITY.md](SECURITY.md) for authentication boundaries, race conditions, secret handling and interrupted recovery.

## Persistence and recovery

PostgreSQL uses the pgdata named volume. Docker Compose stop and start preserve it. Avoid deleting volumes when diagnosing a failed startup. Inspect docker compose ps and docker compose logs migrate first. A healthy PostgreSQL service precedes migrations. The Flagsmith image supplies its own health check.

Back up both stores. Stop the app and poller before copying the entire data directory (including any SQLite WAL). Use pg_dump inside the database container for PostgreSQL. Restore a PostgreSQL dump into a separate empty database, restore the corresponding SQLite backup, then verify project and environment identities with the read-only CLI. Protect .env and backups with operator-only filesystem permissions.

## Testing

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Use a disposable, freshly initialized local project for live tests. Set FLAGPILOT_TEST_INSTANCE=isolated and enable writes. Build and start both apps, install Playwright Chromium, then run:

```sh
node --env-file=.env node_modules/vitest/vitest.mjs run tests/live
node --env-file=.env node_modules/@playwright/test/cli.js test
```

The browser test captures screenshots after executing real checkout requests. CI defines a fresh Compose deployment, bootstraps an ephemeral organisation and exercises the same workflow. See [validation results](docs/validation.md) for the checks actually executed.

## Scope and attribution

Only allowlisted environment defaults are recoverable. Multivariate allocations, V2 versioning, segment and identity overrides are outside the direct-write adapter. Unsupported changes require the native Flagsmith workflow. Identity preview reports current SDK observations. There is no counterfactual audience estimate, automatic production mutation or AI-generated incident narrative. This release targets a single local operator. A multi-tenant remote deployment would require a different identity and access model.

FlagPilot AI uses the MIT license. See [notices](NOTICE.md) and the [upstream license](docs/FLAGSMITH-LICENSE.md). For Toggle Wars Track 03, the contribution is the independent incident investigation and verified recovery workflow around open-source Flagsmith. [Demo video script](docs/demo-script.md) · [Submission checklist](docs/submission.md)

The overview checks configured expiry dates even when a flag has not changed. Poll observations identify whether the observed state revision matches a locally verified change. An unmatched production observation calls for investigation and may have been authorized outside FlagPilot.
