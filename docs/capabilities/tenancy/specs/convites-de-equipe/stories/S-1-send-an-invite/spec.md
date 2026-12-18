# S-1 Send an invite

Status: draft
Depends on: —
Covers: R-1, R-2, R-3, R-15, R-16, R-17, R-19

## Context

Today only support can add a person to a workspace. An `owner` or `admin` of the active organization wants to invite a colleague by e-mail, choosing the role the colleague will get, and to know at once whether the invite left.

## Behavior

The admin fills the invite form with one e-mail address and a role, `admin` or `member`, and sends it. The system trims and lower-cases the address, checks who is asking and what was entered, writes a `pending` invitation that expires 168 hours later (D-10), records that the admin sent it, and hands the invite e-mail to the sender before anything is kept (D-12). The e-mail names the organization, the admin, the accept link and the expiry date. When the e-mail cannot be handed over within 5 seconds (D-12), nothing is kept and the admin is told to try again. While the request runs, the form shows that it is sending and cannot be sent twice; when it answers, the form shows the outcome.

## Acceptance criteria

- AC-1: Given an `owner`, then an `admin`, of the active organization, when each sends `  Ana@Example.COM ` with role `admin`, then `member`, then each answer is `201` with `id`, `email` `ana@example.com`, the role sent and `expiresAt` 168 hours after the invitation's `created_at` (D-9, D-10), and the organization has one `pending` invitation per send with that e-mail, role and the sender as inviter (D-3).
- AC-2: Given an admin of the active organization, when an invite answers `201`, then one `invitation_events` row exists for it with kind `sent`, the admin as actor, no previous invitation and the organization's id (D-4).
- AC-3: Given an admin named `Bia` of the organization `Acme`, when an invite to `ana@example.com` answers `201`, then exactly one e-mail is handed to `ana@example.com` naming `Acme`, `Bia`, the link `{webUrl}/invitations/{id}/accept` with the returned `id` (D-10) and the expiry date as `YYYY-MM-DD` in UTC (D-12).
- AC-4: Given an admin of the active organization, when the e-mail is an address of 254 characters, then one of 255 characters, one with no `@`, one with two `@` and one with no dot in the domain, then the first answers `201` and each other answers `422 invalid_email`; and when the role is `owner`, then missing, each answers `422 invalid_role` (D-9); no refused request writes an invitation or an event, or hands over an e-mail.
- AC-5: Given a session with no active organization, then a `member` of the active organization sending an invalid e-mail, when either sends an invite, then each answers `403 forbidden` (D-9), and no invitation, event or e-mail exists.
- AC-6: Given an admin of the active organization, when the sender of the invite e-mail fails, then answers after 6 seconds, then answers after 4 seconds, then the first two answer `502 send_failed` with no invitation and no event kept, and the third answers `201` (D-12).
- AC-7: Given an admin opens the invite form, when nothing is entered yet, then the e-mail field is blank, no role is chosen and the send action is disabled until both are filled.
- AC-8: Given an admin sent the form, when the request has not answered, then the form shows that it is sending, its send action is disabled, and a second click makes no second request.
- AC-9: Given an admin sent the form, when the answer is `502 send_failed`, then `403 forbidden`, then `422 invalid_email` or `422 invalid_role`, then no answer at all, then the form shows, in order, a message that the invite was not sent and can be tried again, a message that only an admin can invite, a message on the field refused, and the same try-again message; each time the entered e-mail and role are kept.
- AC-10: Given an admin sent the form, when the answer is `201`, then the form shows a confirmation naming the invited e-mail and the `expiresAt` date, and goes back to the state of AC-7.

## Decisions cited

- D-1: the invitation the send creates is `pending`, with the inviter and the e-mail trimmed and lower-cased.
- D-2: the `sent` event that records who sent the invitation and when.
- D-3: the `invitations` row the send writes, with `team_id` null.
- D-4: the `invitation_events` row of kind `sent`.
- D-5: the event is written inside `withOrganization`, under the policy of `invitation_events`.
- D-6: the insert in `invitations` is made only for the session's active organization, by an `owner` or `admin`.
- D-8: the migration that adds the checks and indexes of `invitations` and creates `invitation_events`, run before the send writes its first row.
- D-9: the send endpoint, its input, its `201` and the errors `403`, `422 invalid_email`, `422 invalid_role` and `502 send_failed`, checked in the order of its table.
- D-10: the accept link in the e-mail and the lifetime of 168 hours.
- D-12: the port `InviteMailer`, the content of the e-mail and the call before commit with its limit of 5 seconds.
- D-15: where the invite form sits, that this story creates the `Invitations` screen with the form alone, and the general message for a code with no message of its own.

## Own interfaces

- The invite form of the `Invitations` screen (D-15): a field for one e-mail address, a choice of role between `admin` and `member`, and a send action that calls the send endpoint (D-9). Its states are those of AC-7 to AC-10.

## Out of scope

- Refusing a second invite to a pending address or to a current member (`409 invite_pending`, `409 already_member`): S-2.
- The seat check and its errors (`409 seats_exhausted`, `503 seats_unavailable`): S-3.
- The hourly limit (`429 rate_limited`): S-4.
- Accepting the invite through the link: S-5.
- The list of pending invites, resending and revoking: S-6, S-7, S-8.
- Inviting several addresses at once.

## Verification

- AC-1, AC-2, AC-4, AC-5, AC-6: integration tests of the send endpoint in `apps/api`, against the database, with a fake `InviteMailer` that can fail or delay.
- AC-3: integration test reading what the fake `InviteMailer` received; and one end-to-end test in `apps/playwright` that sends an invite and reads the e-mail from the test mailbox.
- AC-2 also: the tenant isolation test of `invitation_events` (D-5): a `sent` row of organization A is not seen from organization B.
- AC-7 to AC-10: component tests of the invite form, with the send request mocked per answer.

## Open questions

None.
