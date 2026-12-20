# Operations

Status: draft · Applies to: ...

<!-- How this project gets from a merged change to production and back: environments, configuration, deploy, rollback, flags, budgets. Failure handling and alerts: RELIABILITY.md. Delivery indicators: QUALITY_SCORE.md, "Delivery". -->

## Environments

| Environment | URL | Deployed from | When | Data |
|---|---|---|---|---|
| ... | ... | ... | ... | ... |

## Practices

<!-- "Here": where the practice lives and how it is checked. "Source": the doc that defines it. -->

| Practice | Here | Source |
|---|---|---|
| Configuration and env vars | ... | [SECURITY.md](SECURITY.md), "Secrets" |
| Build | ... | ... |
| Deploy | ... | ... |
| Rollback | ... | ... |
| Database migrations in a deploy | ... | [DATA.md](DATA.md), "Migrations" |
| Feature flags | ... | ... |
| Release and versioning | ... | ... |
| Dependency updates | ... | [SECURITY.md](SECURITY.md), "Dependencies" |
| Performance budgets | ... | [foundations/performance.md](foundations/performance.md) |

## Registries

### Configuration

<!-- Names only, never values. -->

| Variable | Read by | Required | Default | Secret |
|---|---|---|---|---|

### Feature flags

| Flag | Guards | Owner | Default | Remove by |
|---|---|---|---|---|

### Performance budgets

| Surface | Indicator | Budget | Measured by | Current |
|---|---|---|---|---|

### Runbooks

| Situation | Steps | Last used |
|---|---|---|
