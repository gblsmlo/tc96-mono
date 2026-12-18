# S-3 Keep invites within the plan's seats: tasks

Spec: spec.md
Model: opus · high, because the story uses a port that billing implements, a call to a capability other than the owner

## Tasks

| ID | Task | Serves | Unit | Waits for | Done when |
| --- | --- | --- | --- | --- | --- |
| T-1 | Declare the seat-limit port of D-11 and a test double of it | AC-1, AC-4, AC-5 | `packages/core/tenancy` | — | the port is exported, and the double returns a set number, fails or answers after a set delay |
| T-2 | Count the used seats of an organization: its members plus its pending invitations not expired | AC-1, AC-2, AC-3 | invitations store, server | — | an integration test over two organizations returns each one's count, without expired, canceled or accepted invitations |
| T-3 | Lock the organization row, count, and refuse with `409 seats_exhausted` before the e-mail when one more seat does not fit | AC-1, AC-6 | send endpoint, `apps/api` | T-1, T-2 | a send with no free seat answers 409, keeps no row and does not call the e-mail port; two parallel sends for the last seat keep one invitation |
| T-4 | Refuse with `503 seats_unavailable` when the seat limit fails or takes more than 2 seconds | AC-4, AC-5 | send endpoint, `apps/api` | T-3 | a failing double and one that answers after 2.5 seconds both answer 503; one that answers after 1.5 seconds answers 201 |
| T-5 | Run the seat check after the input checks, in the order of D-9 | AC-7 | send endpoint, `apps/api` | T-3 | an invalid e-mail sent to a full organization answers 422 `invalid_email` |
| T-6 | Hand the seat-limit port to the send endpoint from the composition of `apps/api` | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7 | `apps/api` composition | T-1 | the endpoint receives the port from the composition and its tests replace it with the double |
| T-7 | Write each criterion as a scenario in `test-cases/` with its test as proof | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7 | `test-cases/` | T-3, T-4, T-5 | every criterion has a scenario whose proof names a test that passes |
