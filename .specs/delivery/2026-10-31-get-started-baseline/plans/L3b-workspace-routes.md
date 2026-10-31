---
layer: L3b
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L3a, L2b]
status: Approved
---

**Goal.** Every domain route opts into a `workspace` macro that resolves the caller's workspace from the session,
and the admin reads access, creates, renames and manages members over HTTP.

**Skills.** `tc96-backend:elysia-build`, `tc96-backend:elysia-schema`, `tc96-core:http-contract`,
`tc96-backend:bun-test-build`

**Consumes.**
- `createApiApp`, `createCaller`, problem body — `plans/L3a-api-conventions.md#provides`
- workspaces core — `plans/L2b-workspaces-core.md#provides`
- workspaces contract — `plans/L1c-workspace-records-model.md#provides`

### Provides

- Macro `{ workspace: true }` → context `{ userId: number; sessionId: string; workspace: WorkspaceResponse; organizationId: number; role: MemberRole }`;
  401 problem without session; 403 problem when the decision is not `ready`.
- `GET /workspaces/current` (session only) → 200 `WorkspaceAccess` | 401
- `POST /workspaces` body `createWorkspaceBody` → 201 `WorkspaceResponse` | 401 | 409 (`slug-taken` with `errors[].path ['slug']`, `already-has-workspace`) | 422
- `PATCH /workspaces/current` body `renameWorkspaceBody` → 200 | 403 `forbidden` | 422
- `GET /members` → 200 `MemberResponse[]`
- `PATCH /members/:id/role` body `memberRoleBody` → 200 | 403 `forbidden` | 404 | 409 `last-owner` | 422
- `POST /members/:id/archive`, `POST /members/:id/unarchive` → 200 | 403 `forbidden` | 404 | 409 `last-owner`
- `GET /me` → 200 user

### Must hold

- The template's `/users` and `/users/:id` routes deny by default: a session is required, reads return only members of
  the caller's workspace, writes touch only the caller's own user, and no problem body echoes the request (the 409
  included) — G3 of L3a, OWASP ASVS 4.1.5, 4.2.1 (owner, 2026-10-31)
- The workspace comes only from the session; no route takes a slug or organization id to select it — ADR-0001 §5
- Access read from the database on every request, so archive and role changes apply on the next one — ADR-0001 Gains, AC-17, AC-22
- Rename and member management as the repository decides: owner and admin manage, only an owner acts on an owner, a
  `member` nothing — AC-15, AC-16, AC-55, AC-56
- The last active owner is never lowered nor archived — AC-20
- No route deletes a member — AC-19
- Another workspace's member id answers the same 404 as an unknown id — AC-13

### Free to decide

Problem `type` URIs, OpenAPI summaries, module split.

### Checks

- **I24** (—) a guarded route answers 401 without cookie; 403 problem for `first_access`, `archived`, `unresolved`; 200 for `ready` · `integration`
- **C78** (AC-06) a signed-in user with no membership gets `{ status: 'first_access' }` · `integration`
- **C79** (AC-08) POST valid → 201 with the slug; then `current` → `ready` with role `owner` · `integration`
- **C80** (AC-09) taken slug → 409 path `['slug']`; reserved slug → 422 path `['slug']`; nothing created · `integration`
- **C81** (AC-10) a second POST by a user with a workspace → 409; still one membership · `integration`
- **C82** (AC-11, AC-12) archived → `current` is `archived` and `GET /members` 403; two active memberships, none on the session → `unresolved` and 403 · `integration`
- **C83** (AC-15) owner and admin PATCH → 200, slug unchanged; a body with `slug` → 422 · `integration`
- **C84** (AC-16) a `member` PATCH → 403 problem; name unchanged · `integration`
- **C85** (AC-17) owner archives a member; that member's next guarded request → 403 · `integration`
- **C86** (AC-18) after unarchive, the member's next guarded request → 200 · `integration`
- **C87** (AC-19) `DELETE /members/:id` → 404 or 405 and the member remains · `integration`
- **C88** (AC-20) with one active and one archived owner, lowering or archiving the active one → 409 `last-owner`; with two active owners, an owner lowers the other → 200 · `integration`
- **C89** (AC-22) an admin changes a member to `admin`; that member's next request sees `role: 'admin'` and may rename · `integration`
- **C90** (AC-13) a member id of workspace B → 404 with the same body shape as an unknown id · `integration`
- **C184** (AC-55) an admin's role change to `owner`, role change of an owner, archive of an owner → 403, member unchanged; the same by an owner → 200 · `integration`
- **C185** (AC-56) a `member`'s archive, unarchive and role change → 403; nothing changes · `integration`

### Surface, size, done

- **Surface:** `apps/api/src/{utils/workspace,modules/workspaces,modules/members,modules/me}`, `apps/api/test`; widened by the owner on
  2026-10-31: `apps/api/src/modules/users` (closing the template's open `/users` routes, G3 of L3a),
  `apps/api/src/app.ts` (mounting its modules), `apps/api/src/utils/problem` and `apps/api/src/utils/auth` (401 before
  validation, G3 of L3b) (owner, 2026-10-31: `errors[].path` is
  `string[]`, as the vocabulary says; L3a shipped a string)
- **Size:** about 300 lines; backend http family; G3 (tenancy guard, sessions)
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
