# Convites de equipe: row-level policies

Status: draft

Who may read and write the invitations, their events and the membership an accepted invitation creates.

## Decisions

### D-5 Policies of invitation_events

Status: accepted

| Command | Who may | Condition |
| --- | --- | --- |
| select | the application role `tc96_app` | `organization_id` equals `app.organization_id` (`invitation_events_tenant_isolation`) |
| insert | the application role `tc96_app` | the same |
| update | nobody | no policy |
| delete | nobody | no policy; rows leave only with their organization |

Every read and write runs inside `withOrganization`. Test: a row written for organization A is not seen, and cannot be written, from a transaction of organization B, and nothing is seen outside `withOrganization`.

Rejected: no row policy, filtering in code, because this table is read by no Better Auth query and nothing stops it from failing closed.

### D-6 Access to invitations

Status: accepted

`invitations` has no row policy, as today: Better Auth reads an invitation before the invitee is a member.

| Command | Who may | Condition |
| --- | --- | --- |
| select | an `owner` or `admin` of the organization, through the invitations store | `organization_id` equals the session's active organization |
| select | the invitee, on accept | the `id` of the link and the session user's verified `email` equal the row's |
| insert | an `owner` or `admin`, through the send and resend endpoints | `organization_id` equals the session's active organization |
| update | an `owner` or `admin` (cancel), or the invitee (accept) | as for select |
| delete | the send endpoint only, for the row it just created when the e-mail fails (D-12) | the same request |

Test: every method of the invitations store run against two organizations that share a user reads and changes only the rows of its own; a query in that store without the `organization_id` filter fails the test.

Rejected: a policy on `app.organization_id`, because the invitee has no active organization when accepting and would see nothing.

### D-7 Membership created by accepting

Status: accepted

Accepting inserts one row in `members`: `organization_id` from the invitation, `user_id` from the session, `role` from the invitation. No other path of this epic inserts in `members`. Test: accepting an invitation of organization A creates no membership of organization B, and a second accept of the same invitation creates none.

Rejected: letting the client send the organization or the role, because the invitation already holds both.
