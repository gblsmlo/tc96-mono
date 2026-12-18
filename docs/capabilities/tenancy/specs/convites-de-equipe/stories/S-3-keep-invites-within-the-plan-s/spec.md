# S-3 Keep invites within the plan's seats

Status: planned
Depends on: S-1
Covers: R-20, R-22

## Context

An admin of a workspace on a plan with a fixed number of seats invites colleagues by e-mail. The members plus the invites still waiting for an answer must never take more seats than the plan gives, and an invite is refused rather than sent when nobody can say how many seats there are.

## Behavior

When an admin sends an invite, the system counts the seats the organization already uses: its members plus its pending invitations that have not expired. Expired, canceled and accepted invitations, and the members and invitations of any other organization, take no seat. The invite is kept and its e-mail sent only when one more seat still fits in the plan's seat limit; otherwise the admin gets `409 seats_exhausted`, no invitation is kept and no e-mail leaves (D-9, D-11).

When the seat limit cannot be read, because it fails or takes more than 2 seconds, the invite is refused with `503 seats_unavailable`, with no invitation kept and no e-mail sent (D-11).

Two admins sending at the same moment never both take the last free seat (D-11). A malformed request is still answered as malformed before any seat is counted (D-9).

## Acceptance criteria

- AC-1: Given an organization whose seat limit is 5, with 3 members and 1 pending invitation that has not expired, then with 3 members and 2 such invitations, when an admin sends an invite to a new e-mail, then the first answers `201` and the second answers `409 seats_exhausted` with no invitation kept and no e-mail sent (D-9, D-11).
- AC-2: Given an organization whose seat limit is 5, with 3 members, 1 pending invitation that has not expired, 1 pending invitation whose expiry date has passed and 1 canceled invitation, when an admin sends an invite to a new e-mail, then the response is `201` (D-9, D-11).
- AC-3: Given organization A, whose seat limit is 5, with 4 members and no pending invitation, and organization B, where the same user is an admin, with 10 pending invitations that have not expired, when that admin sends an invite with A as the active organization, then the response is `201` (D-9, D-11).
- AC-4: Given an organization with a free seat whose seat limit read fails with an error, when an admin sends an invite, then the response is `503 seats_unavailable`, no invitation is kept and no e-mail is sent (D-9, D-11).
- AC-5: Given an organization with a free seat whose seat limit answers after 1.5 seconds, then after 2.5 seconds, when an admin sends an invite, then the first answers `201` and the second answers `503 seats_unavailable` with no invitation kept (D-9, D-11).
- AC-6: Given an organization with exactly one free seat, when two admins send invites to two different e-mails at the same moment, then one answers `201`, the other answers `409 seats_exhausted`, and the organization holds exactly one new pending invitation and one `sent` event (D-9, D-11).
- AC-7: Given an organization with no free seat, when an admin sends an invite to `not-an-email`, then the response is `422 invalid_email`, not `409 seats_exhausted` (D-9).

## Decisions cited

- D-9: the `409 seats_exhausted` and `503 seats_unavailable` answers of the send endpoint, and the order in which its checks run.
- D-11: the port that gives the seat limit, what counts as a used seat, the lock on the organization row, and the 2-second limit on reading the seats.
- D-3: the `invitations` table whose rows a refused send must leave unchanged.
- D-4: the `invitation_events` table where a refused send writes no row.

## Own interfaces

None.

## Out of scope

- The implementation of the seat limit by billing: this story uses the port of D-11 and a test double of it.
- The seat check when an expired invitation is resent (S-7).
- The order between the seat check and the refusals of S-2 and S-4: the story that ships them places them as D-9 orders.
- Showing the plan's seats or their use to the admin.
- Changing the plan or buying seats.
- Invitations that already exceed the seat limit when this story ships: they stay pending.

## Verification

- AC-1 to AC-5 and AC-7: integration tests of the send endpoint in `apps/api` against the database, with a test double of the seat-limit port that returns a set number, fails or answers after a set delay; each checks the response, the `invitations` rows (D-3) and `invitation_events` rows (D-4), and that the e-mail port was not called when refused.
- AC-6: integration test that fires two send requests in parallel against the database and checks the two answers and the rows kept.
- Each criterion is written as a scenario in `test-cases/` with its test as proof.

## Open questions

None.
