# S-2 Refuse a repeated invite: tasks

Spec: spec.md
Model: opus · high, because the story reads the account e-mail of users, which the `auth` capability holds, to refuse a current member

## Tasks

| ID | Task | Serves | Unit | Waits for | Done when |
| --- | --- | --- | --- | --- | --- |
| T-1 | Refuse a send when the organization has a `pending` invitation for the normalized address, before any e-mail | AC-1, AC-2, AC-3 | server: the invitations feature of `apps/api` | — | a repeated address answers `409 invite_pending` with no new row, event or e-mail, and an accepted, canceled or foreign invitation still lets the send answer `201` |
| T-2 | Refuse a send to the e-mail of a member of the organization, after the pending check | AC-4, AC-5 | server: the invitations feature of `apps/api` | T-1 | a member's address answers `409 already_member`, a member of another organization gets `201`, and an address both pending and member answers `invite_pending` |
| T-3 | Answer `409 invite_pending` when `invitations_pending_email_key` refuses a concurrent insert | AC-6 | server: the invitations store | T-1 | two simultaneous sends of one address leave one row, one event and one e-mail, and the loser answers `409 invite_pending` |
| T-4 | Prove that no answer of the send depends on the address having an account | AC-7 | server: integration test of `POST /invitations` | T-1, T-2 | the answers for an address with an account and one without are equal in status and keys, for `201` and for `409` |
| T-5 | Show each refusal's message beside the address field of the invite form, keeping the typed address | AC-8 | client: the invite form | T-1, T-2 | the form shows the message of `## Own interfaces` for each code and still holds the address |
| T-6 | Write the scenarios of AC-1 to AC-8 in `test-cases/`, each pointing to its proof | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8 | `test-cases/` | T-3, T-4, T-5 | every criterion has a scenario whose proof passes |
