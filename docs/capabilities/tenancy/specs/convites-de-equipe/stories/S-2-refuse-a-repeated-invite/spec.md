# S-2 Refuse a repeated invite

Status: draft
Depends on: S-1
Covers: R-11, R-12, R-13

## Context

An admin who invites an address twice, or invites someone who already belongs to the workspace, must not send a second e-mail nor hold a second seat. The refusal tells the admin why, and never tells whether the address has an account in the product.

## Behavior

When an admin sends an invite, the address is compared after it is trimmed and lower-cased (D-9). If the organization already has a `pending` invitation for that address, expired or not (D-1), the send answers `409` with the code `invite_pending` (D-9). Otherwise, if the address is the e-mail of a user who is a member of the organization, the send answers `409` with the code `already_member` (D-9). The pending check runs first (D-9). An invitation that is `accepted` or `canceled`, or that belongs to another organization, does not block a new one.

A refused send keeps no invitation, writes no event and sends no e-mail. Two sends of the same address at the same time give one invitation: the other is refused as `invite_pending`, because the organization holds at most one `pending` invitation per address (D-3).

Whether the address has an account in the product changes neither the status nor the body of any answer (D-9). `already_member` speaks only of members of the admin's own organization, whom the admin already sees.

The invite form shows each refusal as its own message beside the address field and keeps what the admin typed.

## Acceptance criteria

- AC-1: Given an organization with a `pending` invitation for `ana@example.com` whose expiry is after the current time, then one whose expiry has passed, when an admin sends an invite to `ana@example.com`, then each answer is `409` with `{ "code": "invite_pending" }`, and the organization still has one invitation and one `sent` event for that address and no e-mail is sent (D-9, D-1).
- AC-2: Given an organization with a `pending` invitation for `ana@example.com`, when an admin sends an invite to `  Ana@Example.COM `, then the answer is `409` with `{ "code": "invite_pending" }` (D-9).
- AC-3: Given `ana@example.com` has, in the admin's organization, only an `accepted` invitation and no membership, then only a `canceled` invitation, then only a `pending` invitation in another organization, when an admin sends an invite to `ana@example.com`, then each answer is `201` and one invite e-mail is sent (D-9).
- AC-4: Given `bia@example.com` is the e-mail of a user who is a member of the admin's organization, then of a user who is a member only of another organization, when an admin sends an invite to `bia@example.com`, then the first answers `409` with `{ "code": "already_member" }`, keeps no invitation and sends no e-mail, and the second answers `201` (D-9).
- AC-5: Given `bia@example.com` is the e-mail of a member of the organization and the organization also has a `pending` invitation for it, when an admin sends an invite to `bia@example.com`, then the answer is `409` with `{ "code": "invite_pending" }` (D-9).
- AC-6: Given no invitation for `cid@example.com`, when two admins of the organization send an invite to `cid@example.com` at the same time, then one answer is `201`, the other is `409` with `{ "code": "invite_pending" }`, and the organization has one `pending` invitation, one `sent` event and one e-mail sent for that address (D-3, D-9).
- AC-7: Given `dan@example.com` has an account in the product and `eva@example.com` has none, and neither is a member of the organization, when an admin invites each of them, then again invites each of them, then both first answers are `201` with the keys `id`, `email`, `role` and `expiresAt` only, and both second answers are `409` with `{ "code": "invite_pending" }` only (D-9).
- AC-8: Given the invite form with `ana@example.com` typed, when the send answers `invite_pending`, then `already_member`, then the form shows the matching message of `## Own interfaces` beside the address field, and the field still holds `ana@example.com`.

## Decisions cited

- D-9: the send endpoint, its `409 invite_pending` and `409 already_member` refusals, the order of its checks and its answer that never depends on an account.
- D-1: a `pending` invitation past its expiry still counts as pending; `accepted` and `canceled` ones do not.
- D-3: the unique index `invitations_pending_email_key`, which refuses a second `pending` row for the same address and organization.
- D-15: the invite form where the two refusals are shown, each with its own message, keeping what was entered.

## Own interfaces

The messages of the invite form, in the product's language:

| Code | Message |
| --- | --- |
| `invite_pending` | `This address already has a pending invitation.` |
| `already_member` | `This address already belongs to the workspace.` |

## Out of scope

- Sending a pending invitation again from the refusal: the admin does it from the pending list (S-7).
- Refusing an invite for lack of seats or for the hourly limit (S-3, S-4).
- Telling the admin who sent the pending invitation, or when it expires, in the refusal.

## Verification

- AC-1 to AC-7: integration tests of `POST /invitations` in `apps/api`, against the database, with the invite mailer replaced by a recorder that counts the e-mails handed to it. AC-6 runs the two requests on two connections at the same time.
- AC-8: component test of the invite form, with the send answer stubbed.
- AC-1 to AC-8: scenarios written in `test-cases/`, each pointing to its proof.

## Open questions

None.
