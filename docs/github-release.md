# Publish and verify on GitHub

The public repository owner is chosen at publication. Actions needs no configured repository secrets, Flagsmith Cloud account, paid AI provider or developer Docker installation. Use standard hosted Ubuntu and keep artifacts within your account's allowance. The runner and its test services last for the job. [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)

## Publish after approval

Use Bash, Git Bash or a Codespaces terminal with Git and GitHub CLI. Extract the supplied ZIP and change into the folder containing package.json. The following targets a **new personal public repository** called flagpilot-ai. If you have an existing approved repository, use its owner/name instead, skip repository creation and check the remote before pushing. The archive contains the release tree; a checkout also retains commit history.

```bash
gh auth login
gh auth setup-git
owner=$(gh api user --jq .login)
repo="$owner/flagpilot-ai"
git init -b main
git branch -M main
# Set the badge URL to this account before the first public commit.
sed "s|github.com/GITHUB_OWNER/flagpilot-ai|github.com/$repo|g" README.md > README.publish
mv README.publish README.md
git add .
git diff --cached --name-only
git diff --cached --check
git diff --cached --quiet || git commit -m "Prepare FlagPilot AI hosted acceptance"
```

Review the staged file list before committing. If Git requests an identity, set your own git user.name and user.email. From the prepared repository, the following commands create the public remote and push the branch:

```bash
gh repo create "$repo" --public
git remote add origin "https://github.com/$repo.git"
git push -u origin main
```

For a checkout with an existing origin, inspect `git remote -v` and reuse the approved remote instead of adding it again. Never force-push to replace somebody else's history.

## Run, inspect and retain evidence

The push starts **FlagPilot checks**. The workflow also supports pull requests and manual dispatch after ci.yml reaches the default branch. Enable GitHub Actions in repository settings if organization policy permits it. Watch the push run or explicitly start a new run from **Actions → FlagPilot checks → Run workflow**.

```bash
gh workflow run ci.yml --ref main
gh run list --workflow ci.yml --branch main --limit 5
read -rp "Run ID from the list: " run_id
gh run watch "$run_id" --exit-status
gh run view "$run_id" --json url,headSha,status,conclusion
gh run download "$run_id" --dir acceptance-download
```

Check that the SHA matches the commit you intend to release. Verify the persistence and evidence steps succeeded, then review the three reports, service-state log and browser media. The job uses synthetic users, password inputs, generated credentials and a masked management key. Shareable reports contain case numbers and outcomes. The workflow excludes request traces, raw tool logs, database files and environment files from uploads. Available evidence is uploaded on failures too. A missing report means its stage did not produce results. Artifacts expire after three days. Record the successful run URL and SHA in the release checklist. [Manual workflow dispatch](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)

## Record interactively with Codespaces

Check the publishing account's **Billing & licensing → Usage** and its Codespaces budget before creating a session. Personal GitHub Free includes 120 core-hours and 15 GB-month per month; Pro includes 180 and 20 respectively. Remaining usage, storage, organization policy and machine availability determine whether this session fits. Use a stop-usage budget or an account without paid overage enabled. If quota is unavailable, the hosted browser video is still available as demo footage. [Included usage](https://docs.github.com/en/billing/reference/product-usage-included) · [Codespaces billing](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces)

1. In the published repository choose **Code → Codespaces → Create codespace on main**. Use the default Linux development environment and check `docker info`, `docker compose version`, and `df -h .` in its browser terminal. Use `nvm install 24 && nvm use 24` when Node 24 is missing. If the codespace lacks a permitted Docker daemon or adequate disk, stop it and use the Actions recording.
2. Run the README first-run setup **inside the codespace**. For the initial Flagsmith account setup and for recording, forward the three remote ports from your own computer using the lightweight GitHub CLI below. Leave this command running. This keeps the browser's loopback Host and Origin compatible with FlagPilot's operator authentication. Direct hosted preview URLs use a different origin.
3. Use http://localhost:8000 for initial Flagsmith setup. Finish seeding and start the dashboard, demo and poller in separate codespace terminals. Open http://127.0.0.1:3000 and http://127.0.0.1:3001 in your local browser. Connect the operator before recording, hide terminals containing secrets and follow [the timed script](demo-script.md).
4. Keep port visibility private. Stop the codespace after recording and delete it after retrieving any material you need. Retained codespaces consume storage. Actions remains the source of Docker acceptance evidence.

```bash
# On your computer. Docker, Node and the repository are unnecessary here.
gh auth login
gh codespace list
read -rp "Codespace name: " cs
gh codespace ports forward 8000:8000 3000:3000 3001:3001 -c "$cs"
# After recording, interrupt the forwarding command and stop the remote machine.
gh codespace stop -c "$cs"
```

This route has been checked against the CLI and billing documentation. A real account session and recording remain unverified. [Private loopback forwarding](https://cli.github.com/manual/gh_codespace_ports_forward)
