# S-5 Accept an invite: tasks

Spec: spec.md
Model: opus · high, because the story cites decisions of `rls-policies.md` (D-5, D-6, D-7), changes who may write a membership, and reads the auth capability's session and verified e-mail

## Tasks

| ID | Task | Serves | Unit | Waits for | Done when |
| --- | --- | --- | --- | --- | --- |
| T-1 | Add the accept to the invitations store: in one transaction, lock the invitation by `id` and verified `email`, refuse it unless `pending` and not expired, set it `accepted`, insert the `members` row of D-7 and the `accepted` event inside `withOrganization` of its organization | AC-1, AC-2, AC-3, AC-4, AC-6 | `packages/core/tenancy` | — | store tests accept once, refuse a second and a concurrent accept, refuse an expired invitation, and write only in the invitation's organization |
| T-2 | Add `POST /invitations/{id}/accept`, open to any signed-in user, answering `200`, `401 unauthenticated` and one `404 invite_not_found` for every other case | AC-1, AC-3, AC-4, AC-5 | `apps/api` | T-1 | the integration tests of AC-1 to AC-5 pass |
| T-3 | Prove the isolation of the accept across two organizations that share the user | AC-6 | `apps/api` | T-2 | the integration test of AC-6 and the isolation tests of D-5 and D-7 pass |
| T-4 | Build the accept screen at the link of D-10 with its accept action, its accepting state and its confirmation | AC-7, AC-8 | `apps/web` | T-2 | the component tests of AC-7 and AC-8 pass |
| T-5 | Show sign in and sign up on a `401`, each coming back to the same link | AC-9 | `apps/web` | T-4 | the component test of AC-9 passes and the sign-in page returns to `/invitations/{id}/accept` |
| T-6 | Show the not-available state on a `404` and the try-again state on any other failure | AC-10 | `apps/web` | T-4 | the component tests of AC-10 pass |
| T-7 | Write the scenarios in `test-cases/` and the end-to-end test that signs up through the link, verifies the address and accepts | AC-1, AC-9 | `test-cases/`, `apps/playwright` | T-5, T-6 | the end-to-end test ends on the confirmation and the user is a member with the invitation's role |
