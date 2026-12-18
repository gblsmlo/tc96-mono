# Convites de equipe

Status: draft · Capability: tenancy

## Outcome

A workspace admin adds colleagues to the workspace by inviting them by e-mail, without opening a support ticket. Proven by the number of invites accepted per week, per workspace.

## Capabilities

| Key | Role | Why |
| --- | --- | --- |
| tenancy | owner | who belongs to a workspace changes: admins invite people, and an accepted invite creates a membership. A workspace of this epic is an organization (`organizations`), as the person answered. |
| billing | reached | the number of seats of the workspace's plan, read through a port tenancy declares |
| notifications | reached | the invite e-mail, sent through a port tenancy declares |
| auth | reached | the session's active organization, and the signed-in account with its verified e-mail, read when an invite is accepted |

## Requirements

| ID | Requirement | Origin | In briefing | Source | Status |
| --- | --- | --- | --- | --- | --- |
| R-1 | An admin invites a person to the workspace by entering one e-mail address. | market | yes | common practice | accepted |
| R-2 | Only an admin of the workspace can send an invite. | market | yes | common practice | accepted |
| R-3 | The admin chooses, when inviting, the role the person gets: `admin` or `member`. | market | no | common practice | accepted |
| R-4 | An invite link can be used to join only once. | market | no | common practice | accepted |
| R-5 | An invite expires 7 days after it was last sent and can no longer be accepted. | market | no | common practice | accepted |
| R-6 | A person who accepts an invite becomes a member of the workspace with the invite's role. | market | yes | common practice | accepted |
| R-7 | An invite is accepted only by a signed-in account whose verified e-mail is the invited address; a person with no account signs up first. | market | no | common practice | accepted |
| R-8 | The admin sees the workspace's pending invites, each with its e-mail, role, sender and expiry date. | market | no | common practice | accepted |
| R-9 | The admin can resend a pending or expired invite, and the link sent before stops working. | market | no | common practice | accepted |
| R-10 | The admin can revoke a pending invite, and its link stops working. | market | no | common practice | accepted |
| R-11 | A second invite to an e-mail that already has a pending invite in the workspace is refused. | market | no | common practice | accepted |
| R-12 | An invite to the e-mail of a current member of the workspace is refused. | market | no | common practice | accepted |
| R-13 | No response or screen of the invite flow tells whether an e-mail address has an account in the product. | market | no | OWASP Authentication Cheat Sheet, Authentication and Error Messages | accepted |
| R-14 | A workspace sends at most 20 invite e-mails, new or resent, in any 60 minutes. | market | no | common practice | accepted |
| R-15 | When the invite e-mail cannot be handed to the sender, no invite is kept and the admin is told to try again. | market | no | common practice | accepted |
| R-16 | The invite e-mail names the workspace, the admin who sent it and the expiry date. | market | no | common practice | accepted |
| R-17 | Each invite keeps who sent, resent, revoked and accepted it, and when. | market | no | common practice | accepted |
| R-18 | An admin sees and acts only on the invites of their own workspace, and an invite joins only the workspace that issued it. | market | no | OWASP Top 10 2021, A01 Broken Access Control | accepted |
| R-19 | The invite form, the pending-invites list and the accept screen each show a distinct empty, loading and error state. | market | no | common practice | accepted |
| R-20 | When the seats of the plan cannot be read, the invite is refused. | market | no | common practice | accepted |
| R-21 | Only an admin of the workspace can resend, revoke or list its invites. | market | no | common practice | accepted |
| R-22 | The members plus the pending invites of a workspace never exceed the seats of its plan; an invite that would exceed them is refused. | own | yes | "O número de membros mais convites pendentes não pode passar dos assentos do plano do workspace." | accepted |

## Out of scope

- Invite by public link: the briefing defers it ("Não precisamos de convite por link público agora").
- Inviting several addresses at once, or from a file: one address per invite.
- Changing the role of a pending invite: the admin revokes it and invites again.
- The invited person declining an invite: an unanswered invite expires.
- Removing members or changing a member's role.
- Changing the plan, buying seats, or showing seat usage: billing's own screens.
- Tracking the delivery of the invite e-mail (bounces, opens): notifications' own concern.
- Changes to sign-in or sign-up: the accept flow uses them as they are.
- An audit trail in another capability: the record stays on the invite (R-17).

## Documents

| Document | Written | Why |
| --- | --- | --- |
| design.md | yes | the epic reaches billing, notifications and auth, and the send endpoint, the accept link, the seat check, the e-mail, the hourly limit and the pending list are shared by stories |
| data-model.md | yes | the epic gives the existing invitation entity its states and adds the invitation event |
| schema.md | yes | `invitations` gains checks and indexes, and `invitation_events` is stored |
| rls-policies.md | yes | `invitation_events` holds rows owned by an organization, and accepting an invitation changes who may write a membership |
| migration.md | yes | `invitations` already exists and gains checks and a unique index its current rows may break |

## Story map

| ID | Story | Depends on | Covers | Status |
| --- | --- | --- | --- | --- |
| S-1 | Send an invite | — | R-1, R-2, R-3, R-15, R-16, R-17, R-19 | draft |
| S-2 | Refuse a repeated invite | S-1 | R-11, R-12, R-13 | draft |
| S-3 | Keep invites within the plan's seats | S-1 | R-20, R-22 | planned |
| S-4 | Limit invites per hour | S-1 | R-14 | planned |
| S-5 | Accept an invite | S-1 | R-4, R-5, R-6, R-7, R-17, R-18, R-19 | draft |
| S-6 | List pending invites | S-1 | R-8, R-18, R-19, R-21 | draft |
| S-7 | Resend an invite | S-6 | R-5, R-9, R-14, R-17, R-18, R-21 | draft |
| S-8 | Revoke an invite | S-6 | R-10, R-17, R-18, R-21 | draft |

## Open questions

- Which package implements `SeatAllowance` (D-11): tc96-mono has no billing code yet. Owner: product.

## Gate log

| Date | Gate | Round | Verdict | Judge |
| --- | --- | --- | --- | --- |
| 2026-12-17 | A | 1 | gate A: fail (rows 7, 9) | independent |
| 2026-12-17 | A | 2 | gate A: fail (rows 9) | independent |
| 2026-12-17 | A | 3 | gate A: pass | independent |
| 2026-12-17 | B S-3 | 1 | gate B S-3: fail (rows 5) | independent |
| 2026-12-17 | B S-3 | 2 | gate B S-3: fail (rows 5) | independent |
| 2026-12-17 | B S-4 | 1 | gate B S-4: fail (rows 5) | independent |
| 2026-12-17 | B S-3 | 3 | gate B S-3: pass | independent |
| 2026-12-17 | B S-4 | 2 | gate B S-4: fail (rows 4, 5) | independent |
| 2026-12-17 | B S-4 | 3 | gate B S-4: pass | independent |
