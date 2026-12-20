# Security

Status: draft · Applies to: ...

<!-- This project's security decisions: one row per topic, then the registries. A topic's definition lives in its source, never here. A row missing here is a finding. -->

## Reporting a vulnerability

<!-- Details of an open vulnerability never go in a public issue or in this repository. -->

| Question | Answer |
|---|---|
| Where to report | ... (a private channel: an address or a form) |
| Supported versions | ... |
| When to expect an answer | ... |

## Topics

<!-- "Here": where the control lives in this code and how it is checked. "Source": the doc that defines it. -->

| Topic | Here | Source |
|---|---|---|
| Authentication and sessions | ... | ... |
| Authorization | ... | [Data Flow § 2](foundations/data-flow.md#2-layers-and-the-trust-boundary) |
| Input validation | ... | [Schema First § 5](foundations/schema-first.md#5-input-and-output) |
| Database queries | ... | ... |
| Output and XSS | ... | ... |
| CSRF | ... | ... |
| CORS | ... | ... |
| Response headers and CSP | ... | ... |
| Secrets and configuration | ... | ... |
| Errors and logging | ... | ... |
| API limits | ... | ... |
| File uploads | ... | ... |
| Outbound requests | ... | ... |
| Dependencies | ... | ... |
| Vulnerability reports | ... | ... |

## Registries

### Trust boundaries

| Boundary | Untrusted side | Validated by |
|---|---|---|

### Permissions

| Action | Who may | Checked in | Test |
|---|---|---|---|

### Secrets

<!-- Never the values. -->

| Secret | Source | Read by | Rotation |
|---|---|---|---|

### Response headers

| Header | Value | Set in |
|---|---|---|

### Personal data

<!-- A row before the field is stored. -->

| Data | Why kept | Stored in | Encrypted at rest | Who may read | Logged |
|---|---|---|---|---|---|

### Accepted risks

| Risk | Why accepted | Decided by | Review by |
|---|---|---|---|
