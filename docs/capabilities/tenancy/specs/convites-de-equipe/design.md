# Convites de equipe: design

Status: draft

The endpoints, the seat check, the e-mail, the hourly limit and the pending list that two or more stories share. Every endpoint is a feature of `apps/api` beside `/users` and `/tasks`, acts on the session's active organization (`sessions.active_organization_id`) and is open to its `owner` and `admin` members only, unless it says otherwise.

## Decisions

### D-9 Send endpoint

Status: accepted

`POST /invitations`

- Input: `{ "email": string, "role": "admin" | "member" }`. `email` is trimmed and lower-cased before any check.
- Output `201`: `{ "id", "email", "role", "expiresAt" }`.
- Errors, each a body `{ "code": string }`:

| Status | `code` | When |
| --- | --- | --- |
| 403 | `forbidden` | the session has no active organization, or its user is not an `owner` or `admin` of it |
| 422 | `invalid_email` | `email` is not one address of at most 254 characters with one `@` and a dot in the domain |
| 422 | `invalid_role` | `role` is not `admin` or `member` |
| 429 | `rate_limited` | the limit of D-13 is reached; header `Retry-After` in seconds |
| 409 | `invite_pending` | the organization already has a `pending` invitation for `email`, expired or not |
| 409 | `already_member` | `email` is the e-mail of a user with a `members` row in the organization |
| 409 | `seats_exhausted` | the seat check of D-11 fails |
| 503 | `seats_unavailable` | the seats cannot be read, as D-11 says |
| 502 | `send_failed` | the e-mail of D-12 was not handed over; no invitation is kept |

The checks run in the order of the table. A `201` writes one `invitations` row (D-3) and one `sent` event (D-4). A response never depends on whether `email` has an account in the product.

Used by: S-1, S-2, S-3, S-4

Rejected: Better Auth's own invite endpoint, because the seat check, the hourly limit and the events must run in the same transaction as the write.

### D-10 Accept link and lifetime

Status: accepted

- The link is `{webUrl}/invitations/{id}/accept`, where `id` is the invitation's id.
- `expires_at` is the creation time plus 168 hours (7 days).
- The link opens the accept screen of `apps/web`, which calls `POST /invitations/{id}/accept` with no body. This endpoint is open to any signed-in user.
- `200` `{ "organizationId", "role" }`: the invitation was `pending`, its `expires_at` was after the current time, and the signed-in user's `email` equals the invitation's with `email_verified` true. The invitation becomes `accepted` and its membership is created (D-7).
- `401 { "code": "unauthenticated" }`: no one is signed in; the screen sends the person to sign in or sign up and back to the link.
- `404 { "code": "invite_not_found" }`: any other case, the same answer whatever the reason.
- A resend or a revoke sets the invitation to `canceled`, so its link answers `404` from then on.

Used by: S-1, S-5, S-7, S-8

Rejected: a random token in the link, because the link alone never joins: it needs the invited, verified e-mail signed in.

### D-11 Seat check

Status: accepted

- Tenancy declares the port `SeatAllowance` in `packages/core/tenancy`: `seatLimit(organizationId) -> integer`. Billing implements it.
- Used seats are the organization's `members` rows plus its `pending` invitations whose `expires_at` is after the current time.
- An invitation is created, or an expired one resent, only when used seats plus one is not more than `seatLimit`. Resending an invitation that is not expired holds no new seat and is not checked.
- The count and the write run in one transaction that first locks the organization's `organizations` row (`select ... for update`), so two admins cannot both take the last seat.
- When `seatLimit` fails or takes more than 2 seconds, the invitation is refused with `503 seats_unavailable`.

Used by: S-3, S-7

Rejected: Better Auth's member limit of the organization plugin, because it counts members only and not pending invitations.

### D-12 Invite e-mail

Status: accepted

- Tenancy declares the port `InviteMailer` in `packages/core/tenancy`: `sendInvite({ to, organizationName, inviterName, acceptUrl, expiresAt })`. Notifications implements it over `packages/infra/resend`.
- The e-mail names the organization, the admin who sent it, the link of D-10 and the expiry date as `YYYY-MM-DD` in UTC.
- The invitation row and its event are written in the same transaction as the call, which happens before commit. When the call fails or takes more than 5 seconds, the transaction is rolled back, so no row is kept, and the response is `502 send_failed`.

Used by: S-1, S-7

Rejected: Better Auth's `sendInvitationEmail`, because it runs after Better Auth has written the invitation, outside this transaction.

### D-13 Hourly invite limit

Status: accepted

- An organization may have at most 20 `invitation_events` rows of kind `sent` or `resent` with `created_at` in the last 60 minutes.
- A send or resend that would be the 21st is refused with `429 rate_limited` and no e-mail; `Retry-After` is the number of whole seconds, rounded up, until the oldest of those 20 rows is 60 minutes old.
- The count runs in the transaction of D-11, after the organization row is locked.

Used by: S-4, S-7

Rejected: a limit per admin, because an organization with several admins could then send several times 20 e-mails an hour.

### D-14 Pending list

Status: accepted

- `GET /invitations` -> `200` `[{ "id", "email", "role", "inviter": { "name" }, "createdAt", "expiresAt", "expired" }]`: the organization's `pending` invitations, newest first, `expired` true when `expiresAt` is not after the current time; `403 { "code": "forbidden" }` as in D-9.
- Screen `Invitations`: a section of the organization's settings in `apps/web`, reached from the settings menu by an `owner` or `admin`. It shows one row per invitation of that answer, and each row holds the actions on it: `Resend` and `Revoke`.
- Its states: loading, while `GET /invitations` has not answered; empty, when the answer is `[]`, with the text that no invitation is pending; error, when the request fails, with a retry action.

Used by: S-6, S-7, S-8

Rejected: one endpoint and one screen per action, because the admin then has no single place to see an invitation and act on it.

### D-15 Invite form

Status: proposed

- The invite form is part of the `Invitations` screen of D-14, above the list of pending invitations. It sends `POST /invitations` (D-9) and keeps what was entered when the answer is an error.
- S-1 creates the `Invitations` screen with the form alone, reached from the settings menu as D-14 says; S-6 adds the list under the form. After a `201`, the list, when present, is read again.
- Each `code` of D-9 that a story gives its own message is shown with that message under the form; any other `code`, or no answer, is shown with the general message that the invite was not sent and can be tried again.

Used by: S-1, S-2, S-6

Rejected: a page of its own for the form, because the admin then leaves the list of pending invitations to invite someone and comes back to check it.
