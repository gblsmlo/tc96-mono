# Convites de equipe: migration

Status: draft

`invitations` gains checks and indexes, after its existing rows are made to fit them; `invitation_events` is created.

## Decisions

### D-8 Steps

Status: accepted

1. For each `(organization_id, lower(email))` with more than one `pending` row, set every one but the newest to `canceled` (one-way).
2. Add `invitations_role_check` and `invitations_status_check` as `not valid`: they hold for rows written from now on, and existing rows keep their values (reversible: drop them).
3. Create `invitations_pending_email_key` and `invitations_organization_status_idx` `concurrently` (reversible: drop them).
4. Create `invitation_events` with its policy (reversible: drop it).

- Backfill: none for `invitation_events`; invitations sent before the epic have no events.
- Lock: steps 1 and 2 take a short write lock on `invitations`; step 3 takes none. No downtime is expected.
- Rollback: steps 4, 3 and 2 in reverse. Step 1 is not undone.
- No step deletes data.

Rejected: rewriting the `role` of existing rows to fit the check, because their old values would be lost; and deleting the duplicated pending rows, because canceling keeps them visible and frees the index the same way.
