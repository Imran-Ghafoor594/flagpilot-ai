# Final judge review · Toggle Wars Track 03

**GO for the tested release.** A fresh anonymous clone and GitHub's public API identify the repository and the exact tested commit. The supplied acceptance ZIP matches the digest published by GitHub. The run exercised the pinned Flagsmith Docker stack and completed the checkout failure and approved recovery story. [Hosted run](https://github.com/Imran-Ghafoor594/flagpilot-ai/actions/runs/46168593050) · [Checksums, counts and service observations](docs/validation.md#hosted-evidence-verified-on-28-november-2026)

| Independent audit finding | Maintainer disposition |
|---|---|
| The evidence gate checks nonempty reports; the audit lacked the artifact and run SHA. | Matched the ZIP digest, parsed all three XML reports and reconciled their counts with tests.log. All 27 cases passed with zero skips for commit 2c3793485f642d1abc93d8d00a916b099a397ea4. Future runs require their own evidence. |
| Uploaded evidence expires after three days. | Recorded the run, digest and figures in the validation ledger. Keep the downloaded media for the submission. |
| A crash can leave an applying claim. | Known single-operator limitation. Reconcile the journal against fresh upstream reads before releasing the claim as described in SECURITY.md. |
| Persistence spans two storage layers. | The PostgreSQL volume preserved flag data. The SQLite snapshot survived on the runner's filesystem. |
| Two unrelated files and a placeholder badge were published. | Inspected both files before removal. Each contained the same 1,418-byte listing of tracked paths. The badge now targets the published repository. |
| CI action runtime upgrade proposed separately. | Deferred. This release preserves the tested workflow and dependencies. |

The dashboard reports per-write outcomes, including partial recovery. Polling supplies observation times and can miss intermediate changes. The demo uses synthetic identities, a loopback-only backend and allowlisted defaults. Segment overrides, multivariate restoration, automated production changes and AI advice are outside the demo. Use Node 24.12 or later.

**Submission handoff.** Confirm team registration and Track 03 selection, record and publish the narrated video, test both public links, then submit and retain the receipt. The hosted clips support the demonstration. The complete recording script is in [docs/demo-script.md](docs/demo-script.md).
