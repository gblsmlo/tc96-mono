# S-4 Limit invites per hour

Status: planned
Depends on: S-1
Covers: R-14

## Context

An admin of a workspace sends invite e-mails from the product's own sender. A workspace that sends too many in a short time, by mistake or by abuse, would spoil that sender for everyone, so the invites a workspace sends in one hour are capped.

## Behavior

When an admin sends an invite, the system counts the invite e-mails the admin's organization sent, new or resent, in the last 60 minutes (D-13), whoever sent them. When that count is already 20 (D-13), the invite is refused with `429 rate_limited` and a `Retry-After` header that says in how many seconds the oldest of those 20 e-mails stops counting; no invitation is kept and no e-mail leaves (D-9, D-13). Below 20 (D-13), the send goes on to the checks that follow it.

Only e-mails that were sent count: revocations and acceptances do not (D-2, D-13), and an e-mail that failed to leave left no event behind (D-12), so it counts for nothing. The count belongs to the organization, never to one admin and never to another organization (D-13). A malformed request is still answered as malformed before the count (D-9), and the limit is read after the organization row is locked, so two admins sending at the same moment never both take the last free slot (D-11, D-13).

## Acceptance criteria

- AC-1: Given an organization with 19 events of kind `sent` or `resent` created in the last 60 minutes, then with 20, when an admin sends an invite to a new e-mail, then the first answers `201` and the second answers `429 rate_limited` with no invitation kept, no event written and no e-mail sent (D-9, D-13).
- AC-2: Given an organization with 20 events of kind `sent` or `resent` whose oldest was created 61 minutes ago, then 59 minutes ago, when an admin sends an invite to a new e-mail, then the first answers `201` and the second answers `429 rate_limited` (D-9, D-13).
- AC-3: Given an organization with 19 events of kind `sent` or `resent` in the last 60 minutes, plus 3 of kind `revoked` and 3 of kind `accepted` in the same period, when an admin sends an invite to a new e-mail, then the response is `201` (D-2, D-9, D-13).
- AC-4: Given an organization with 20 events of kind `sent` or `resent` whose oldest was created 10 minutes ago, then 59 minutes and 30.5 seconds ago, when an admin sends an invite, then each answers `429 rate_limited` with `Retry-After` `3000`, then `30` (D-9, D-13).
- AC-5: Given an organization with 20 events in the last 60 minutes written by two different admins, and a second organization, where one of those admins is also an admin, with no event, when an admin of the first organization sends an invite, then the response is `429 rate_limited`, and when that user sends one with the second organization active, then the response is `201` (D-9, D-13).
- AC-6: Given an organization with 20 events in the last 60 minutes, when an admin sends an invite to `not-an-email`, then to an address that already has a pending invitation in the organization, then the first answers `422 invalid_email` and the second answers `429 rate_limited`, not `409 invite_pending` (D-9, D-13).
- AC-7: Given an organization with 19 events of kind `sent` or `resent` in the last 60 minutes, when two admins send invites to two different e-mails at the same moment, then one answers `201`, the other answers `429 rate_limited`, and the organization holds exactly one new `sent` event and one new pending invitation (D-9, D-11, D-13).

## Decisions cited

- D-2: the events of kind `sent` and `resent` are what the limit counts; `revoked` and `accepted` are not.
- D-4: the `invitation_events` table, whose rows the count reads.
- D-9: the `429 rate_limited` answer with its `Retry-After` header, and the order in which the checks of the send endpoint run.
- D-11: the transaction that locks the organization row first, inside which the count runs.
- D-12: an e-mail that fails to leave rolls back its event, so a failed send adds nothing to the count.
- D-13: the limit of 20 per organization in 60 minutes, the value of `Retry-After`, and the count run after the lock.

## Own interfaces

None.

## Out of scope

- Applying the limit to a resend (S-7): this story limits the send endpoint, and S-7 uses the same count.
- A limit per admin, per address or per day.
- Showing the admin how many invites are left in the hour.
- Changing the limit of 20 or its window of 60 minutes (D-13) per organization or per plan.

## Verification

- AC-1 to AC-6: integration tests of the send endpoint in `apps/api` against the database, with the clock fixed and `invitation_events` rows seeded at set ages; each checks the response, its `Retry-After` header, the invitations and events kept, and that the e-mail port was not called when refused.
- AC-7: integration test that fires two send requests in parallel against the database and checks the two answers and the rows kept.
- Each criterion is written as a scenario in `test-cases/` with its test as proof.

## Open questions

None.
