# Integration contract
Reviewed release v2.295.2. The [tagged OpenAPI schema](https://github.com/Flagsmith/flagsmith/blob/v2.295.2/openapi.yaml), [view implementation](https://github.com/Flagsmith/flagsmith/blob/v2.295.2/api/features/views.py), [upstream Compose](https://github.com/Flagsmith/flagsmith/blob/v2.295.2/docker-compose.yml) and [self-hosting guides](https://github.com/Flagsmith/flagsmith/tree/v2.295.2/docs/docs/deployment-self-hosting) are the basis for this adapter.

| Operation | Contract under /api/v1/ |
|---|---|
| Project discovery | GET projects/ |
| Environment discovery and creation | GET environments/?project=ID and POST environments/ |
| Feature definitions and creation | GET or POST projects/ID/features/ |
| Environment states | GET features/featurestates/?environment=ID |
| Direct state update | PATCH features/featurestates/ID/ with environment, feature, enabled and supported nested typed value |
| Identity evaluation | @flagsmith/nodejs getIdentityFlags with the local apiUrl and environment key |

Organisation Settings → API Access issues the management credential. Requests use Authorization with the Api-Key scheme. The live v2.295.2 project index also returns a bare array. The client validates flat and paginated lists. Paginated links must stay on the original endpoint. Values may contain sensitive configuration. This demo only ingests explicitly allowlisted public feature names. Direct writes target simple, unversioned environment defaults. Overrides and multivariate allocations require review in Flagsmith.

Track 03 rewards reusable integrations around a running open-source Flagsmith. The [challenge](https://www.wemakedevs.org/hackathons/flagsmith), [rules](https://www.wemakedevs.org/hackathons/flagsmith/rules) and [judging guidance](https://www.wemakedevs.org/blogs/how-to-win-toggle-wars) call for a public repository, setup instructions and a short working demo.
