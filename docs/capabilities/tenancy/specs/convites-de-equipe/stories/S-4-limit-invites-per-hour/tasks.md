# S-4 Limit invites per hour: tasks

Spec: spec.md
Model: sonnet · medium, because the story matches none of the rows above it: it adds a check to the send endpoint of the owner capability, with no policy, migration, sign-in rule or other capability involved

## Tasks

| ID | Task | Serves | Unit | Waits for | Done when |
| --- | --- | --- | --- | --- | --- |
| T-1 | Count an organization's `sent` and `resent` events of the last 60 minutes and give the age of the oldest | AC-1, AC-2, AC-3, AC-5 | invitations store, server | — | an integration test over two organizations returns each one's count, without `revoked` or `accepted` events or events older than 60 minutes |
| T-2 | Compute `Retry-After` as the whole seconds, rounded up, until the oldest of the 20 events is 60 minutes old | AC-4 | invitations store, server | T-1 | an event 10 minutes old gives 3000 and one 59 minutes 30.5 seconds old gives 30 |
| T-3 | Refuse with `429 rate_limited` and `Retry-After` when the count is 20, after the lock of the organization row | AC-1, AC-2, AC-4, AC-5, AC-7 | send endpoint, `apps/api` | T-1, T-2 | a send at the limit answers 429 with the header, keeps no row and does not call the e-mail port; two parallel sends for the last slot keep one invitation |
| T-4 | Run the limit check after the input checks and before the duplicate and seat checks, in the order of D-9 | AC-6 | send endpoint, `apps/api` | T-3 | an invalid e-mail at the limit answers 422 and a pending duplicate at the limit answers 429 |
| T-5 | Write each criterion as a scenario in `test-cases/` with its test as proof | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7 | `test-cases/` | T-3, T-4 | every criterion has a scenario whose proof names a test that passes |
