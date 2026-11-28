# Validation ledger

| Phase | Changed files | Executed checks |
|---|---|---|
| 1 · Contract and repository | Workspace manifests, lockfile, TypeScript configuration, LICENSE, NOTICE.md, docs/upstream.md | Inspected v2.295.2 schema, management authentication, deployment and SDK types. Installed pinned packages and initialized Git. |
| 2 · Self-hosting | docker-compose.yml, infrastructure/start.sh, scripts/init.mjs, scripts/seed.ts, packages/flagsmith-client | Docker CLI and socket absent in this workspace. Source-based live checks recorded below. |
| 3 · Drift and snapshots | packages/core/model.ts, store.ts, operations.ts | Unit tests exercise comparison, immutable records, normalization and integrity. |
| 4 · Rollback | packages/core/recovery.ts, tests/unit/core.test.ts | Verified unit cases include stale approval, concurrent approvers, partial recovery, failed write, silent no-op, verified success and write protection. |
| 5 · Incident demonstration | apps/demo, scripts/poll.ts, scenario.ts, development-drift.ts | TypeScript check and Next production build. |
| 6 · Dashboard and CLI | apps/web, packages/cli, scripts/app.mjs, SECURITY.md | ESLint, strict TypeScript, CLI help and Next production build. |
| 7 · Installation | .github/workflows/ci.yml, tests/live, tests/e2e | Clean-directory npm installation and checks. Compose execution requires a Docker host. |
| 8 · Optional features | None | Optional AI advisor deferred until deployment checks pass. |
| 9 · Submission | README.md, CONTRIBUTING.md, docs/demo-script.md, docs/submission.md | The public repository and video submission are operator-owned external steps. |

## Executed commands and observations

- Reviewed the upstream tagged source archive and registry manifest for flagsmith/flagsmith:2.295.2. The repository pins the multi-architecture digest.
- Ran the upstream Django migrations and bootstrap on an isolated PostgreSQL 16.2 database. Started the v2.295.2 API with outbound Python sockets restricted to loopback and Flagsmith telemetry disabled.
- Ran node scripts/seed.ts --confirm and node scripts/development-drift.ts --confirm. Development, Staging and Demo Production each returned both checkout flags. The development flag change was verified by a fresh read.
- Ran npm run test:live. Four integration tests passed, including bad credentials, stale approval, verified Boolean recovery, a partial restore after a real HTTP authorization failure, and typed string recovery.
- Ran npm ci, npm run lint, npm run typecheck and npm test in a fresh application directory. All 20 unit tests passed.
- Docker Compose v2.39.4 accepted the interpolated configuration with config --quiet. The actual up -d --wait attempt exited 1 because this workspace denies the Docker daemon socket. The source-hosted run uses a different PostgreSQL version from the Compose deployment. The hosted acceptance run below subsequently covered startup and recreation.
- Ran npm run build for the dashboard and checkout. Both production routes built successfully.
- Ran npm run test:e2e with Chromium. The first browser attempt exposed an origin mismatch between localhost and 127.0.0.1. Both routes now validate the actual Host against an explicit loopback allowlist and require matching browser Origin. The complete browser workflow then passed with real telemetry and a verified rollback.
- Repeated the complete Playwright workflow with a fresh FlagPilot SQLite database for the included screenshots. The browser test passed in 15.4 seconds. It exercised both Next.js production applications, the real SDK, the live Management API and the persisted incident timeline.
- Verified CLI health and the development-versus-demo-production diff, evaluated the synthetic member identity, and checked expiry detection on an unchanged flag. Scanned both compiled browser bundles for the server credential variable names.
- The CI workflow now includes an explicit persistence check. It captures a SQLite snapshot and the live defaults, recreates the CI containers with the existing PostgreSQL volume, and compares the resulting records. Local Compose configuration validation passed again. Docker socket access was denied on retry, so the hosted run below provides the recreation result.

## Final release review · 28 November 2026

Started from commit 14773a7. Read the official rules and Track 03 criteria. The [readiness report](../SUBMISSION_READINESS.md) contains the requirement matrix, commands, Docker-host acceptance procedure, project description and current decision.

| Execution | New evidence |
|---|---|
| Clean Git checkout, npm ci, lint, strict type check, production build | Successful on Linux, Node 24.22.3 and npm 11.19.1. The lockfile installed 260 packages. |
| npm test | 21 passed. Added explicit approval expiry coverage. |
| Registry lookup and docker-compose config --quiet | Pin matched the published amd64/arm64 manifest. Compose 2.39.4 accepted the configuration. |
| docker-compose up -d --wait | Exit 1, Docker daemon socket operation not permitted. No Docker startup, image pull, or volume recreation is claimed. |
| Fresh source-hosted API, seed and development drift | PostgreSQL 16.2 initialized from scratch. All three environments returned both flags. Seed now also requires write enablement. Verified its rejection in read-only mode and its repeatable success against the live instance. |
| npm run test:live | Four tests passed in 21.96 seconds. Real upstream denial after the first verified write produced partial recovery. |
| npm run test:e2e | Two passed in 22.3 seconds with one Chromium worker against both production builds. The initial control test exposed ambiguous test selectors; scoped accessible-role locators passed on rerun. Tracked screenshots were preserved. |
| Live CLI and UI | Health, diff, flags, snapshot, history and SDK identity evaluation exercised. Observed stable checkout, failure, approval, verification and successful recovery. Inspected partial outcomes in the rendered timeline. |
| Mobile and accessibility | Eight dashboard views and checkout at 390×844, no document overflow or automated axe WCAG 2/2.1 A/AA violations. Keyboard Tab reached Overview. Expanded timeline also fit 320, 768 and 1280 pixel widths. |
| Security and open source | Gitleaks history scan redacted, zero findings. Checked unauthenticated and cross-origin responses, approval expiry, existing stale/concurrency cases, read-only seed, git license notices, lockfile and upstream license bytes. |
| GitHub Actions | actionlint accepted the workflow. Hosted execution was verified subsequently; native Windows and macOS installations were not exercised. |

## Hosted acceptance preparation · 28 November 2026

The acceptance workflow now supports push, pull request and manual dispatch on GitHub-hosted Ubuntu. The workflow uses synthetic identities, fresh local test credentials and the pinned Flagsmith image. Its recreation step compares flag state, checks that the snapshot survives, and confirms stable SDK evaluation. Reports, service and persistence outcomes, dashboard screenshots and browser recordings are allowlisted for a three-day artifact.

Local rehearsal used the source-hosted upstream API and the workflow's JUnit/video configuration. Result: 21 unit cases, four live cases and two browser cases, all passing. Playwright produced two WebM files and two PNGs. Verified XML export strips a synthetic sensitive marker from failure text and preserves the failure count. ESLint, TypeScript and actionlint checks passed. Ignore probes covered nested environment files, SQLite and WAL files, generated dependencies, artifacts and logs. No tracked file matched the new ignore rules.

## Hosted evidence verified on 28 November 2026

GitHub API run and job records identify main commit `2c3793485f642d1abc93d8d00a916b099a397ea4`. Attempt 1 completed successfully, including checkout, lint, type checking, production builds, Docker startup, bootstrap, live and browser checks, persistence, evidence upload and cleanup. [Run 46168593050](https://github.com/Imran-Ghafoor594/flagpilot-ai/actions/runs/46168593050)

Downloaded evidence name: `acceptance-46168593050-1`. The supplied ZIP matches the GitHub artifact metadata SHA-256: `80121a2bbfdb106225405aaa8c9f71023dc34286681115446686091c3413d101`. XML testcase counts independently match tests.log.

| Suite | Executed | Failed | Skipped |
|---|---:|---:|---:|
| Unit | 21 | 0 | 0 |
| Real API integration | 4 | 0 | 0 |
| Chromium browser | 2 | 0 | 0 |

persistence.log records success. services.log records exactly `flagsmith running`, `migrate exited`, `postgres running` before cleanup. The one-shot migration completed as a startup prerequisite. PostgreSQL retained Flagsmith data. SQLite remained on the runner filesystem while containers were recreated. The artifact contains overview and review PNGs and two 800×450 VP9 recordings (13.36 s incident, 6.84 s operator). Raw customer identities or traffic are not part of the demonstration.

This evidence applies to the SHA above. Check the follow-up release commit independently on the Actions page.
