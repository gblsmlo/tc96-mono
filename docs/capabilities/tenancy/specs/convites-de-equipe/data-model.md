# Convites de equipe: data model

Status: draft

The invitation entity that already exists, the states this epic gives it, and a new record of what happened to each one. A workspace of the briefing is an organization (`organizations`).

## Decisions

### D-1 Invitation

Status: accepted

The entity stored in `invitations`, which already exists; tenancy writes it.

| Field | Type | Required |
| --- | --- | --- |
| organization | the organization it joins | yes |
| email | the invited address, lower case, trimmed | yes |
| role | `admin` or `member` | yes |
| status | `pending`, `accepted` or `canceled` | yes |
| expires at | instant | yes |
| inviter | the user who sent it | yes |
| created at | instant | yes |

- States: `pending -> accepted` when it is accepted; `pending -> canceled` when it is revoked or resent. A pending invitation whose `expires at` has passed is expired: it is never accepted, and it stays `pending` until it is resent or revoked.
- Resending cancels the invitation and creates a new one, with a new id and a new `expires at`, for the same e-mail and role.
- An accepted invitation creates one membership (`members`) of the organization with the invitation's role.

Rejected: a separate `expired` status written by a job, because the expiry date already decides it and a job adds a moving part.

### D-2 Invitation event

Status: accepted

A new entity: one row per thing that happened to an invitation; tenancy writes it.

| Field | Type | Required |
| --- | --- | --- |
| organization | the invitation's organization | yes |
| invitation | the invitation it is about | yes |
| kind | `sent`, `resent`, `revoked` or `accepted` | yes |
| actor | the user who did it | yes |
| at | instant | yes |
| previous invitation | for `resent`, the invitation it canceled | no |

- `sent` and `resent` are also what the hourly limit counts (D-13).
- Rows are never changed or removed while their organization exists.

Rejected: columns `revoked_by`, `accepted_by` and so on in `invitations`, because the table belongs to Better Auth's organization plugin and a resend chain needs one row per step.
