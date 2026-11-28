# Record the interactive demo using Codespaces

Docker and Node run remotely. Your computer needs a browser and the GitHub CLI. Use a personal Codespaces allowance with available compute and storage and a stop-usage budget. Keep the ports private. The steps follow the application and CLI contracts; a real Codespaces session was not exercised during the audit.

**1. On your computer**, sign in and create a codespace on the published branch. Keep this terminal open for port forwarding. If an existing codespace is suitable, select its name from `gh codespace list` instead.

```bash
gh auth login
cs=$(gh codespace create -R Imran-Ghafoor594/flagpilot-ai -b main)
gh codespace code -c "$cs" --web
gh codespace ports forward 8000:8000 3000:3000 3001:3001 -c "$cs"
```

**2. In the Codespaces browser terminal**, from the repository root:

```bash
docker info >/dev/null && docker compose version
df -h .
nvm install 24 && nvm use 24
npm ci
test -f .env || node scripts/init.mjs
docker compose config --quiet && docker compose up -d --wait
docker compose ps -a
```

**3. Off camera**, open http://localhost:8000 on your computer. For a fresh installation create the first account, organisation and project named **FlagPilot Demo**. Create an organisation key under **Organisation Settings → API Access**. In the remote editor open the generated private .env. Set FLAGSMITH_MANAGEMENT_KEY and FLAGPILOT_WRITES=true. Copy FLAGPILOT_TOKEN privately for dashboard login. Do not share this file.

```bash
node --env-file=.env scripts/seed.ts --confirm
node --env-file=.env scripts/demo-key.ts
node --env-file=.env scripts/development-drift.ts --confirm
npm run cli -- health
npm run build
```

**4. Start these in three separate codespace terminals** from the repository root:

```bash
node --env-file=.env scripts/app.mjs web --production
```
```bash
node --env-file=.env scripts/app.mjs demo --production
```
```bash
npm run poll
```

**5. Record** http://127.0.0.1:3000 and http://127.0.0.1:3001 on your computer. Use the forwarded loopback addresses to satisfy Host and Origin checks. Sign in before recording. Place a stable order. From a fourth remote terminal run:

```bash
node --env-file=.env scripts/scenario.ts --confirm
```

Retain the printed snapshot ID. Retry checkout, review the incident, restore both flags from that snapshot and place a new order. Use the [2:30 script](demo-script.md). If quotas or Docker availability prevent recording, the downloaded incident WebM provides authentic footage for narration.

**6. Finish.** After saving your recording, interrupt the forwarding command in the first local terminal and run `gh codespace stop -c "$cs"`. Delete the codespace when you have retrieved everything you need. [CLI forwarding](https://cli.github.com/manual/gh_codespace_ports_forward) · [Codespaces billing](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces)

## Verify a release push

```bash
gh run list -R Imran-Ghafoor594/flagpilot-ai --workflow ci.yml --branch main --commit "$(git rev-parse HEAD)"
# Use the run ID whose head SHA matches this release:
gh run watch RUN_ID -R Imran-Ghafoor594/flagpilot-ai --exit-status
```
