<div align="center">

<img width="100%" alt="FlagPilot AI" src="https://capsule-render.vercel.app/api?type=waving&amp;height=260&amp;color=0:0f172a,50:4338ca,100:0891b2&amp;text=FlagPilot%20AI&amp;fontSize=65&amp;fontColor=FFFFFF&amp;animation=fadeIn&amp;fontAlignY=40&amp;desc=Release%20Safety%20and%20Verified%20Rollback&amp;descAlignY=62&amp;descSize=19" />

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?style=for-the-badge&logo=githubactions)](https://github.com/Imran-Ghafoor594/flagpilot-ai/actions)
![Flagsmith](https://img.shields.io/badge/Flagsmith-Self--Hosted-6633CC?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Open Source](https://img.shields.io/badge/Open%20Source-181717?style=for-the-badge&logo=github)

### Detect drift. Investigate incidents. Recover safely.

An open-source release safety workspace for self-hosted Flagsmith.

**WeMakeDevs × Flagsmith — Toggle Wars | Track 03**

[Features](#key-features) · [Demo](#demo) · [Architecture](#architecture) · [Quick start](#quick-start) · [Verification](#testing--verification)

</div>

## The problem

Feature flags decouple deployment from release, but a configuration change can still break a critical application flow. When environments drift or a release fails, operators need to know what changed, which configuration was previously working, and whether a rollback actually restored the intended state.

## The solution

FlagPilot AI connects to self-hosted Flagsmith and brings configuration observations, recovery snapshots, incident evidence and human-approved rollback into one workspace. It closes the loop between a flag change and application-level recovery without treating a successful write as proof of recovery.

## Demo


[![FlagPilot AI Demo](https://img.youtube.com/vi/LuE8GjeYIS0/maxresdefault.jpg)](https://youtu.be/LuE8GjeYIS0)



The 2:28 narrated demonstration follows a healthy checkout through an intentional feature flag-induced failure and verified recovery.

| Time | Demonstration |
|---|---|
| 00:00 | Healthy checkout |
| 00:15 | Environment drift |
| 00:30 | Recovery snapshot and scenario activation |
| 00:54 | Intentional checkout failure |
| 01:09 | Incident investigation |
| 01:35 | Rollback preview and human approval |
| 02:00 | State verification |
| 02:14 | Successful checkout recovery |

## Key features

| Capability | Purpose |
|---|---|
| Environment drift detection | Compare feature flag configuration across environments. |
| Persistent recovery snapshots | Preserve known configurations for later recovery. |
| Release firewall | Review proposed changes and heuristic risk. |
| Incident timeline | Inspect configuration observations and application failure evidence. |
| Human-approved rollback | Preview and explicitly approve selected production changes. |
| Verified rollback | Read resulting flag states back from Flagsmith and report verification outcomes. |
| SDK-powered checkout demo | Demonstrate the impact of flag changes on a real application execution path. |
| CLI workflows | Support reproducible setup and controlled demonstration scenarios. |

## Architecture

```mermaid
flowchart TD
    O[Operator] --> W[FlagPilot Workspace]
    W --> D[Drift Comparison]
    W --> I[Incident Timeline]
    W --> R[Rollback Review]
    P[Configuration Poller] --> M[Flagsmith Management API]
    M --> P
    P --> S[(Persistent SQLite State)]
    S --> D
    S --> I
    S --> R
    R --> A[Explicit Human Approval]
    A --> M
    M --> V[Fresh State Verification]
    V --> I
    F[Self-hosted Flagsmith] --- M
    F --- DB[(PostgreSQL)]
    C[Checkout Demo] --> SDK[Official Flagsmith SDK]
    SDK --> F
    C --> I
```

*Logical component and data-flow overview, rather than a source-file dependency graph.*

| Layer | Technology |
|---|---|
| Workspace and demo | TypeScript / Node.js |
| Configuration management | Flagsmith Management API |
| Application flag evaluation | Official Flagsmith SDK |
| Recovery and incident persistence | SQLite |
| Flagsmith persistence | PostgreSQL |
| Local infrastructure | Docker Compose |
| Continuous integration | GitHub Actions |

## Flagsmith integration

FlagPilot uses the Management API to observe environment configuration and perform explicitly approved recovery operations. The checkout demo evaluates flags through the official Flagsmith SDK, keeping application behavior connected to the actual flag configuration.

The demonstration uses two flags:

- `experimental_checkout`: selects the experimental checkout path.
- `inject_checkout_failure`: intentionally interrupts the experimental path for a controlled incident demonstration.

The failure injector is a demo mechanism, not a claim that FlagPilot can automatically diagnose every production failure.

## Quick start

### Prerequisites

- Git and npm with a compatible Node.js version (check repository runtime configuration).
- Docker with Docker Compose and sufficient local resources, or a Docker-capable cloud development environment such as GitHub Codespaces.

```bash
git clone https://github.com/Imran-Ghafoor594/flagpilot-ai.git
cd flagpilot-ai
npm ci
node scripts/init.mjs
docker compose config --quiet
docker compose up -d --wait
```

Open Flagsmith at `http://127.0.0.1:8000`. Create an organization and project and generate a management key. Follow the repository's configuration documentation for the required project and environment settings.

Configure the generated `.env` file with the management key. Keep credentials local and never commit `.env`. Enable `FLAGPILOT_WRITES=true` only for the isolated demonstration environment when performing the write-enabled workflow.

```bash
node --env-file=.env scripts/seed.ts --confirm
node --env-file=.env scripts/demo-key.ts
node --env-file=.env scripts/development-drift.ts --confirm
```

Start each process in a separate terminal:

```bash
npm run dev
```

```bash
npm run demo
```

```bash
npm run poll
```

| Service | Local URL |
|---|---|
| FlagPilot workspace | http://127.0.0.1:3000 |
| Checkout demo | http://127.0.0.1:3001 |
| Flagsmith | http://127.0.0.1:8000 |

Use the configured `FLAGPILOT_TOKEN` to connect to the workspace. For Codespaces, forward the required ports privately to your local machine.

### Reproduce the incident and recovery

1. Complete a healthy checkout and inspect the environment comparison.
2. In the isolated demo project, run the scenario command:

   ```bash
   node --env-file=.env scripts/scenario.ts --confirm
   ```

3. Attempt checkout again and inspect the resulting failure and incident timeline.
4. Select the scenario's recovery snapshot, preview the two flag transitions and explicitly approve the rollback.
5. Inspect the verification outcomes and repeat checkout to confirm application-level recovery.

## Testing & verification

[View GitHub Actions runs and available acceptance artifacts](https://github.com/Imran-Ghafoor594/flagpilot-ai/actions).

The previously reviewed acceptance run reported the following results:

| Test category | Passed |
|---|---:|
| Unit tests | 21 |
| Live integration tests | 4 |
| Browser tests | 2 |
| Total | 27 |

The acceptance report also recorded successful persistence checks. Consult the linked CI runs for current results and artifact availability.

### Live demonstration evidence

| Stage | Observed result |
|---|---|
| Baseline | Stable checkout completed |
| Environment comparison | Experimental checkout enabled in Development, disabled in Production |
| Incident | Experimental checkout interrupted by intentional fault injection |
| Rollback preview | Both selected flags proposed to transition from enabled to disabled |
| Verification | Both selected flag outcomes verified as disabled |
| Recovery | Stable checkout completed again |

These observations describe a controlled demonstration, not a production reliability benchmark.

## Security and operational safeguards

- Keep management credentials and operator tokens out of source control, screenshots and recordings.
- Review proposed production configuration changes before explicitly approving them.
- Enable write operations only in an authorized environment.
- Use fresh state verification to distinguish an attempted write from a verified outcome.
- See [SECURITY.md](SECURITY.md) for repository security guidance.

## Limitations

- Risk scores are heuristic decision support, not calibrated predictions of incident probability.
- Configuration rollback cannot undo database migrations, external side effects or unrelated application changes.
- The checkout failure is intentionally injected in an isolated demo environment.
- The demonstrated workflow is self-hosted; no always-on public deployment is claimed.
- Human approval remains part of the recovery workflow; this is not an autonomous production remediation agent.

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md), [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md) for contribution and licensing information.

<div align="center">

**Built for Flagsmith. Designed for safer releases.**

<img width="100%" alt="Imran Ghafoor" src="https://capsule-render.vercel.app/api?type=waving&amp;height=130&amp;color=0:0f172a,50:4338ca,100:0891b2§ion=footer&amp;text=Imran%20Ghafoor&amp;fontSize=26&amp;fontColor=FFFFFF&amp;fontAlignY=70" />

</div>
