# FlagPilot AI submission readiness

**Technical verdict: GO for the hosted-tested application.** The public repository and Docker acceptance evidence are verified. Confirm registration, publish the narrated demo and submit the entry. The follow-up commit contains editorial corrections and cleanup; its workflow result must be checked separately.

| Gate | Evidence |
|---|---|
| Hosted Ubuntu / Docker | [Run 46168593050, attempt 1](https://github.com/Imran-Ghafoor594/flagpilot-ai/actions/runs/46168593050) succeeded on main at `2c3793485f642d1abc93d8d00a916b099a397ea4`. All 19 job steps including setup and cleanup succeeded. |
| Test reports | 21 unit, 4 live integration, 2 browser. All 27 passed, zero failures and zero skips. |
| Persistence | PostgreSQL-backed flag listings matched across container recreation; the SDK evaluated the restored stable settings. The host-side SQLite snapshot ID was still present. |
| Local/source-hosted | Earlier clean Linux checkout, production builds and incident workflow verified. |
| Remaining external work | Registration, published narrated video and form receipt require team confirmation. Codespaces recording steps are documented; account quota and an actual interactive session remain unverified. |

[Final judge review](FINAL_JUDGE_REVIEW.md) · [Validation ledger](docs/validation.md) · [Codespaces commands](docs/github-release.md) · [Timed demo script](docs/demo-script.md)

## Final project description

FlagPilot AI helps a developer answer two questions after checkout breaks: which flag changed, and can we safely restore its previous setting? It reads environment defaults from self-hosted Flagsmith, keeps timestamped snapshots in SQLite and puts configuration observations alongside executed checkout errors and latency. An operator selects the flags to restore, reviews exact changes and approves them. FlagPilot checks for stale state, writes through the real Management API and verifies each result independently. A second checkout exercises the recovered path using the official Node SDK.

## Official requirements

| Organizer criterion or rule | Evidence or owner |
|---|---|
| Track 03: run open-source Flagsmith and build a reusable tool around it | Pinned upstream release, local deployment instructions, CLI and independent safety dashboard. Real source-hosted execution verified. Hosted Docker acceptance passed. |
| Flagsmith must be central | Management state drives comparison and rollback. Official SDK evaluation chooses the checkout path. |
| Public GitHub repository and README explaining setup and integration | Public repository cloned anonymously; README, setup, source and license verified. |
| Short video of working software | Timed 2:30 script in docs/demo-script.md. Record and check the video link. |
| One project, team of 1–4, one team per person, each member registered | Team must confirm eligibility and registration. |
| Deadline | 29 November 2026 at 20:00 IST, equivalent to 19:30 in Karachi. Team must submit before cutoff. |
| AI assistance permitted; team must understand the submission | Rehearse explaining identity evaluation, stale approval and partial writes. Confirm ownership and Code of Conduct compliance. |

Judging covers use of Flagsmith, impact, creativity and the demo video. A working recovery sequence is the evidence to put on screen. [Track and judging](https://www.wemakedevs.org/hackathons/flagsmith) · [Official rules](https://www.wemakedevs.org/hackathons/flagsmith/rules)

## Judge quick-start

Use a fresh clone, Node 24.12 or newer, npm and Docker Engine with Compose v2. Use Docker Desktop in Linux-container mode on Windows or macOS, or Linux Engine with Compose. Run from the repository root. The following first-run commands also work in PowerShell.

```sh
node --version
npm --version
docker version
docker compose version
npm ci
node scripts/init.mjs
docker compose config --quiet
docker compose up -d --wait
docker compose ps -a
```

At http://localhost:8000 create the first account, organization and a project named **FlagPilot Demo**. Generate its organization Management API key under **Organisation Settings → API Access**. In the generated private .env set FLAGSMITH_MANAGEMENT_KEY and set FLAGPILOT_WRITES=true for this disposable demo.

```sh
node --env-file=.env scripts/seed.ts --confirm
node --env-file=.env scripts/demo-key.ts
node --env-file=.env scripts/development-drift.ts --confirm
npm run cli -- health
npm run cli -- diff Development "Demo Production"
```

Start `npm run dev`, `npm run demo` and `npm run poll` in three separate terminals. Open http://127.0.0.1:3000 and connect with FLAGPILOT_TOKEN. Place a stable order at http://127.0.0.1:3001. Run `node --env-file=.env scripts/scenario.ts --confirm` and retain the printed snapshot ID. Repeat checkout, inspect the failed request in Incident timeline, then preview and approve restoration of **both** flags from that snapshot. Confirm two verified outcomes and a successful new order.

## Docker-host acceptance procedure

1. Use the disposable instance above. Confirm `docker version` reports a server. If the daemon socket is denied, start the engine, verify `docker context show` and select a context your account is authorized to use. Keep the same project directory and .env throughout.
2. Execute the following commands in order. The two flag listings must retain the same state IDs, enabled values and typed values. The snapshot ID printed before teardown must appear in the final snapshot list.
3. Record the engine and Compose versions, before/after evidence, health and SDK results. The GitHub workflow performs the data comparisons automatically on a fresh runner.

```sh
npm run cli -- flags "Demo Production" --json
npm run cli -- snapshot "Demo Production" --confirm --json
docker compose down
docker compose up -d --wait
npm run cli -- health
npm run cli -- flags "Demo Production" --json
npm run cli -- snapshots "Demo Production" --json
npm run cli -- impact "Demo Production" demo-member --json
```

Use plain `down` to retain the database volume. For startup failures inspect `docker compose logs --tail 100 postgres migrate flagsmith`. Keep credentials out of shared logs.

## Security and release boundaries

The API requires the operator bearer token. Browser requests must match an allowed loopback Host and Origin. Demo seeding, drift and failure injection target the dedicated named project on the fixed loopback endpoint and require explicit confirmation. During this review, seed initialization was found to accept confirmation while write mode was off. It now also requires FLAGPILOT_WRITES=true. The application is intended for one trusted local operator. Snapshots contain allowlisted public configuration in plaintext.

Expired approvals, stale previews, concurrent local claims, failed verification and partial recovery are covered by the tests. Flagsmith's direct state endpoint has a read/write race with independent external writers. An operation interrupted after a write may require manual reconciliation. The issuer's environment and project isolation are part of the trust boundary. A loopback port can be forwarded by the machine's operator; use a dedicated local installation for demo tests.

## Submission checklist

- [x] Obtain passing Docker startup and recreation evidence on an authorized host.
- [ ] Confirm team eligibility, registration and ownership.
- [x] Publish the team's approved repository and verify public README, screenshots and notices.
- [ ] Record the verified two-minute-thirty-second walkthrough and check the public video link.
- [ ] Submit both links for Track 03 before the deadline and retain confirmation.

## Release verification evidence

| Check or feature | Command or evidence | Result |
|---|---|---|
| Toolchain | node -v, npm -v, standalone docker-compose version | Node 24.22.3, npm 11.19.1, Compose 2.39.4. Docker Engine inaccessible. |
| Image identity | Compared Docker Hub's tag record for flagsmith/flagsmith:2.295.2 with docker-compose.yml | Exact digest 48905c664152d8ae2c843ec9cee72ff197e7caff6e91b959bb851a235915ea35; amd64 and arm64 listed. Container was not pulled. |
| Compose | config --quiet; up -d --wait | Configuration accepted. Startup exited 1: dial unix /var/run/docker.sock: socket: operation not permitted. Hosted volume recreation later passed. |
| Install and build | git clone --local; npm ci; npm run lint; npm run typecheck; npm test; npm run build | Clean Linux checkout installed the lockfile. Both Next.js production builds passed. 21 unit tests passed, including explicit five-minute expiry. |
| Live adapter and recovery | Fresh PostgreSQL 16.2; upstream v2.295.2 migrate, bootstrap and API server; npm run test:live | Four integration tests passed. Includes denied credentials, real partial success, stale approval and fresh verification of Boolean and typed string restoration. |
| Initialization and CLI | node scripts/seed.ts --confirm; node scripts/development-drift.ts --confirm; health, flags, diff, snapshot, history and impact CLI commands | All three environments contained both demo defaults. Development-only drift, stored snapshot, checkout events and restored synthetic identity evaluation verified. |
| Incident and release policy | Playwright incident workflow; unit risk and recovery assertions | Stable order, injected failure, timeline, selected rollback and successful stable retry observed. Unit tests covered configured risk, expiry, preflight, concurrent claims and per-write verification. |
| Secret and project checks | Gitleaks 8.27.2 git --redact --log-opts=--all; git ls-files; upstream license comparison | No detected secret in scanned commit history. Only .env.example tracked. MIT license and upstream Flagsmith/shadcn notices present. package-lock.json tracked and npm ci succeeded. |
| Workflow | actionlint 1.7.7 .github/workflows/ci.yml | Static validation passed. Hosted job and artifact upload subsequently succeeded. CI seeds intentional development drift before testing its comparison. |
| Accessibility | axe-core WCAG 2 A/AA and WCAG 2.1 A/AA rules on the eight dashboard pages and checkout, 390×844 Chromium | No automated violations and no document-level horizontal overflow in those nine states. Manual screen-reader, native mobile and cross-browser certification remain outside the evidence. |

The upstream origin was fixed to loopback and upstream Python external sockets were disabled for the live run. The source-hosted results verify the application and API contract; the Compose deployment uses PostgreSQL 15.5 and still needs its separate acceptance run. The original screenshots remain unchanged in the project. Browser tests now save captures to their run output directory.

**Browser control verification.** The final `npm run test:e2e` passed both tests in 22.3 seconds. The recovery flow exercised checkout, proposal selection, risk preview and approval. The mobile test exercised navigation, keyboard focus, invalid login, retry, valid login, disconnect, environment selection, search, differences-only filtering, comparison acknowledgements, snapshots, snapshot comparison, timeline refresh and evidence expansion, CLI documentation and identity evaluation. The API returned 401 for missing authentication and 403 for a foreign browser origin. A separate browser read verified the partial recovery evidence contained both “verified” and “write-error”. The expanded timeline fit widths of 320, 390, 768 and 1280 pixels.
