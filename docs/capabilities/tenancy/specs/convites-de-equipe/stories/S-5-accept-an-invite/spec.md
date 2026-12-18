# S-5 Accept an invite

Status: draft
Depends on: S-1
Covers: R-4, R-5, R-6, R-7, R-17, R-18, R-19

## Context

A person received the invite e-mail of S-1 and wants to join the workspace with the role the admin chose. The link must join only the person it was sent to, only once, only before it expires, and only the workspace that issued it.

## Behavior

The person opens the link of the e-mail, `{webUrl}/invitations/{id}/accept` (D-10), and the accept screen shows an accept action. When the person accepts, the screen calls the accept endpoint with no body (D-10). When no one is signed in, the answer is `401 unauthenticated` and the screen offers to sign in or to sign up, each coming back to the same link. When the signed-in account's verified e-mail is the invited address, and the invitation is `pending` and its `expires_at` is after the current time, the invitation becomes `accepted`, the person becomes a member of the invitation's organization with the invitation's role (D-7), the acceptance is recorded with who accepted it and when (D-4), and the screen confirms it. In every other case the answer is the same `404 invite_not_found`, whatever the reason, and nothing changes (D-10). The session's active organization plays no part: the membership is always in the organization that issued the invitation.

## Acceptance criteria

- AC-1: Given a `pending` invitation with role `admin`, then one with role `member`, and a signed-in user whose verified e-mail is the invited address, when the user accepts each, then each answers `200` with the invitation's `organizationId` and role (D-10), the invitation's `status` is `accepted`, and the organization has one `members` row for the user with that role (D-7).
- AC-2: Given an invitation that answers `200` on accept, when the `invitation_events` of its organization are read, then one row exists for it with kind `accepted`, the accepting user as actor, no previous invitation and the invitation's `organization_id` (D-4).
- AC-3: Given a `pending` invitation and its invited user signed in, when the user accepts it twice in a row, then two accepts of another invitation are sent at the same time, then in each pair one answers `200` and the other `404 invite_not_found` (D-10), and each organization holds one `members` row for the user and one `accepted` event for the invitation (D-7).
- AC-4: Given a `pending` invitation whose `expires_at` is 1 minute after the current time, then one whose `expires_at` is 1 minute before it (D-10), when the invited user accepts each, then the first answers `200` and the second answers `404 invite_not_found`, stays `pending` and creates no membership and no event.
- AC-5: Given no one signed in, then a signed-in user whose e-mail is not the invited address, then one whose e-mail is the invited address but not verified, then the invited user on a `canceled` invitation, then on an id that does not exist, when each accepts, then the first answers `401 unauthenticated` and each other answers `404` with the same body `{ "code": "invite_not_found" }` (D-10), and no invitation changes `status`, and no membership or event is written.
- AC-6: Given a user who is a member of organization B with B as active organization, and a `pending` invitation of organization A to the user's verified e-mail, when the user accepts it, then the user has a new `members` row in A with the invitation's role, the user's memberships of B are unchanged, and the `accepted` event is seen from a transaction of A and not from one of B (D-5, D-7).
- AC-7: Given the accept screen is open, when the person has not yet accepted, then it shows the accept action; and when the person accepts and the request has not answered, then the screen shows that it is accepting, the action is disabled, and a second click makes no second request.
- AC-8: Given the person accepted on the accept screen, when the answer is `200`, then the screen shows a confirmation that the person joined the workspace with the returned role, and no accept action.
- AC-9: Given no one is signed in, when the person accepts on the accept screen and the answer is `401 unauthenticated` (D-10), then the screen offers to sign in and to sign up; and after signing in as the invited, verified address, the person is back on `{webUrl}/invitations/{id}/accept` of the same `id`.
- AC-10: Given the person accepted on the accept screen, when the answer is `404 invite_not_found`, then any other error status, then no answer at all, then the screen shows, in order, that the invite is not available with no accept action, and twice a message that accepting failed with a try-again action that sends the request again.

## Decisions cited

- D-1: the move `pending -> accepted`, and an expired invitation that is never accepted and stays `pending`.
- D-2: the `accepted` event that records who accepted the invitation and when.
- D-3: the `status` of the `invitations` row the accept changes.
- D-4: the `invitation_events` row of kind `accepted`.
- D-5: the `accepted` event is written inside `withOrganization` of the invitation's organization.
- D-6: the invitee reads and updates the invitation only by the link's `id` and the session's verified `email`.
- D-7: the one `members` row the accept inserts, from the invitation's organization and role and the session's user.
- D-10: the link, the lifetime of 168 hours, the accept endpoint and its answers `200`, `401 unauthenticated` and `404 invite_not_found`.

## Own interfaces

- The accept screen of `apps/web`, at the link of D-10: an accept action that calls the accept endpoint, and the states of AC-7 to AC-10. Its empty state is the one of a `404`: the invite is not available.

## Out of scope

- Declining an invite: an unanswered invite expires.
- Showing the workspace's name or the inviter before accepting: the accept endpoint is the only call of the screen.
- Changes to sign-in or sign-up, beyond coming back to the link.
- Sending, resending or revoking the invite: S-1, S-7, S-8.

## Verification

- AC-1 to AC-5: integration tests of the accept endpoint in `apps/api`, against the database, with invitations written by the test and the clock of `expires_at` set by the test.
- AC-6: integration test with two organizations that share the user, and the tenant isolation test of `invitation_events` (D-5) and of the membership (D-7).
- AC-7, AC-8, AC-10: component tests of the accept screen in `apps/web`, with the accept request mocked per answer.
- AC-9: component test of the `401` state; and one end-to-end test in `apps/playwright` that sends an invite, opens the link signed out, signs up with the invited address, verifies it from the test mailbox, comes back to the link and accepts.

## Open questions

None.
