# S-1 Send an invite: tasks

Spec: spec.md
Model: opus · high, because the story cites decisions of `rls-policies.md` and `migration.md` (D-5, D-6, D-8) and calls the notifications capability through `InviteMailer`

## Tasks

| ID | Task | Serves | Unit | Waits for | Done when |
| --- | --- | --- | --- | --- | --- |
| T-1 | Write the migration of D-8: cancel duplicated pending rows, add the checks and indexes of `invitations`, create `invitation_events` with its policy | AC-1, AC-2 | `packages/infra/database` | — | the migration runs up and back on a copy of the seed, and the isolation test of D-5 passes |
| T-2 | Declare the invitation, its event and the port `InviteMailer` in `packages/core/tenancy` | AC-1, AC-2, AC-3 | `packages/core/tenancy` | — | the package exports the invitation, the `sent` event and `InviteMailer` with the input of D-12, and typechecks |
| T-3 | Write the invitations store: insert a `pending` invitation for the active organization and its `sent` event in one transaction | AC-1, AC-2 | `packages/core/tenancy` | T-1, T-2 | a store test writes one invitation and one event, and the test of D-6 sees no row of another organization |
| T-4 | Implement `InviteMailer` over `packages/infra/resend`, with the organization, inviter, link and expiry date of D-12 | AC-3 | notifications adapter | T-2 | a test of the adapter renders an e-mail holding the four values, the date as `YYYY-MM-DD` in UTC |
| T-5 | Add `POST /invitations` beside `/users` and `/tasks`, with the checks `403`, `422 invalid_email`, `422 invalid_role` in the order of D-9 | AC-1, AC-4, AC-5 | `apps/api` | T-3 | the integration tests of AC-1, AC-4 and AC-5 pass |
| T-6 | Call `InviteMailer` before commit, roll back and answer `502 send_failed` on a failure or after 5 seconds | AC-3, AC-6 | `apps/api` | T-4, T-5 | the integration tests of AC-3 and AC-6 pass with the fake mailer |
| T-7 | Build the invite form with its empty and loading states | AC-7, AC-8 | `apps/web` | T-5 | the component tests of AC-7 and AC-8 pass |
| T-8 | Show the outcome of each answer on the invite form | AC-9, AC-10 | `apps/web` | T-7 | the component tests of AC-9 and AC-10 pass |
| T-9 | Write the scenarios in `test-cases/` and the end-to-end test that sends an invite and reads the e-mail | AC-1, AC-3 | `test-cases/`, `apps/playwright` | T-6, T-8 | the end-to-end test finds the e-mail with the accept link in the test mailbox |
