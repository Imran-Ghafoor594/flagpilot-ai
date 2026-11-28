# Security

Run this single-operator tool on a trusted workstation with loopback ports. Each installation has one token associated with FLAGPILOT_OPERATOR. Use a private GitHub security advisory for reports and include redacted reproduction details. Rotate a compromised token or organisation key, then restart the affected process.

The API checks a bearer token and browser origin. The browser holds the operator token in memory. The Management API key is confined to trusted server processes. The demo receives a separate environment SDK key. The management destination is fixed, redirects are rejected, and the application does not accept arbitrary upstream URLs. Test writes require a dedicated local project. Grant filesystem access only to the operator. SQLite records include allowlisted flag values in plaintext. Only allowlist public configuration. Never place secrets inside those values.

FLAGPILOT_WRITES defaults to false. Snapshot capture, acknowledgements and telemetry still write to local SQLite. Each confirmed rollback uses fresh upstream reads and an environment-level local claim. External writers can race between the final read and PATCH. Flagsmith exposes no conditional write on this route. The review expires after five minutes. A crash leaves the applying proposal and journal intact. Stop other writers and reconcile the journal against fresh API reads before manually releasing an interrupted claim.

The adapter rejects values containing a known local credential, a private-key marker, a bearer/API credential pattern or a sensitive JSON field before persisting the observation. Detection cannot identify every arbitrary secret. Keep the public flag allowlist narrow. Environments requiring native change-request approvals are excluded from direct restoration.
