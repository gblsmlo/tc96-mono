# Convites de equipe: schema

Status: draft

One existing table, `invitations`, gains an index and checks; one new table, `invitation_events`.

## Decisions

### D-3 Table invitations

Status: accepted

The existing table keeps its columns, keys and indexes:

| Column | Type | Null |
| --- | --- | --- |
| id | integer, generated always as identity | not null |
| organization_id | integer | not null |
| email | text | not null |
| role | text | null |
| status | text, default `'pending'` | not null |
| expires_at | timestamptz | not null |
| inviter_id | integer | not null |
| team_id | text | null |
| created_at | timestamptz, default `now()` | not null |

- Primary key `(id)`. Foreign keys `organization_id` to `organizations.id` and `inviter_id` to `users.id`, both `on delete cascade`.
- Indexes `invitations_organization_id_idx (organization_id)` and `invitations_email_idx (email)`.

This epic adds:

- `check (role in ('admin', 'member'))`, named `invitations_role_check`.
- `check (status in ('pending', 'accepted', 'rejected', 'canceled'))`, named `invitations_status_check`. Both are added `not valid` (D-8): existing rows are not checked.
- `unique (organization_id, lower(email)) where status = 'pending'`, named `invitations_pending_email_key`: one open invitation per address and organization, expired ones included.
- Index `(organization_id, status, expires_at)`, named `invitations_organization_status_idx`, for the pending list and the seat count.

`team_id` stays null for every invitation of this epic.

Rejected: a unique index over every status, because an address could never be invited again after a revoke.

### D-4 Table invitation_events

Status: accepted

A new tenant table, made with `tenantTable`, so it has `organization_id` and the policy `invitation_events_tenant_isolation`.

| Column | Type | Null |
| --- | --- | --- |
| id | integer, generated always as identity | not null |
| organization_id | integer, from `tenantTable` | not null |
| invitation_id | integer | not null |
| kind | text | not null |
| actor_id | integer | not null |
| previous_invitation_id | integer | null |
| created_at | timestamptz, default `now()` | not null |

- Primary key `(id)`.
- Foreign keys: `invitation_id` and `previous_invitation_id` to `invitations.id`, `on delete cascade`; `actor_id` to `users.id`, `on delete cascade`.
- `check (kind in ('sent', 'resent', 'revoked', 'accepted'))`.
- `check ((kind = 'resent') = (previous_invitation_id is not null))`.
- Index `(organization_id, kind, created_at)`, named `invitation_events_organization_kind_idx`, for the hourly limit.

Rejected: `actor_id on delete set null`, because the record of who acted would then be lost with the account.
