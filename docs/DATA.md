# Data

Status: draft · Applies to: ...

<!-- Where this project keeps its data on the server side: one row per store, then the registries. Client-side storage: STORAGE.md. Which schema is the source and what derives from it: foundations/schema-first.md. -->

## Stores

<!-- One row per database, bucket, cache or search index. "Owns": the capabilities or domains whose data it holds. -->

| Store | Kind | Owns | Reached through | Environments |
|---|---|---|---|---|
| ... | ... | ... | ... | ... |

## Practices

<!-- "Here": where the practice lives in this code and how it is checked. "Source": the doc that defines it. -->

| Practice | Here | Source |
|---|---|---|
| Schema and migrations | ... | [foundations/schema-first.md § 9](foundations/schema-first.md#9-changing-a-schema-in-use) |
| Drift between contract and table | ... | [foundations/schema-first.md § 8](foundations/schema-first.md#8-drift-between-the-contract-and-the-table) |
| Versioning and concurrent writes | ... | [foundations/data-flow.md, `DF-04`, `DF-05`](foundations/data-flow.md#9-normative-rules-df-) |
| Transactions | ... | ... |
| Seeds and fixtures | ... | ... |
| Backups and restore | ... | ... |
| Retention and deletion | ... | [SECURITY.md](SECURITY.md), "Personal data" |

## Registries

### Migrations

<!-- Only the ones that need a note: irreversible, long-running, or with a data backfill. -->

| Migration | What it does | Reversible | Run before or after deploy | Notes |
|---|---|---|---|---|

### Retention

| Data | Kept for | Then | Enforced by |
|---|---|---|---|

### Backups

| Store | Frequency | Kept for | Last restore test | Recovery point | Recovery time |
|---|---|---|---|---|---|
