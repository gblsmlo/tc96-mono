# Reliability

Status: draft · Applies to: ...

<!-- This project's reliability decisions: one row per practice, then the registries. A practice's definition lives in its source, never here. A row missing here is a finding. -->

## Practices

<!-- "Here": where the practice lives in this code and how it is checked. "Source": the doc that defines it. -->

| Practice | Here | Source |
|---|---|---|
| Timeouts | ... | ... |
| Retries and backoff | ... | ... |
| Idempotency | ... | [Data Flow, `DF-06`, `DF-07`](foundations/data-flow.md#9-normative-rules-df-) |
| Overload and limits | ... | ... |
| Isolation and circuit breakers | ... | ... |
| Degradation and fallback | ... | ... |
| Queues and background jobs | ... | ... |
| Multi-step operations | ... | ... |
| Health checks | ... | ... |
| Startup and shutdown | ... | ... |
| Observability | ... | ... |
| Objectives and alerts | ... | ... |
| Incidents and postmortems | ... | ... |

## Registries

### Failure modes

| Dependency | How it fails | What the user sees | Fails or degrades | Recovery |
|---|---|---|---|---|

### Timeouts and retries

| Call | Timeout | Attempts | Who retries | Idempotent |
|---|---|---|---|---|

### Limits

| Entry | Limit | Value | Past the limit |
|---|---|---|---|

### Queues and jobs

| Queue or job | Handler | Attempts before dead-letter | Alert on |
|---|---|---|---|

### Objectives

| Service | Indicator | Objective | Window | Measured at |
|---|---|---|---|---|

### Alerts

| Alert | Condition | Page or ticket | What to do |
|---|---|---|---|
