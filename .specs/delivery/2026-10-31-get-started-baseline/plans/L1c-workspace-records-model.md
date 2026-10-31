---
layer: L1c
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L1a]
status: Approved
---

**Goal.** Repositories, routes and the admin code against the workspace, membership and `records` tables and the
workspaces, records and shared contracts, with tenancy and table-free contract invariants proved over every package.

**Skills.** `tc96-backend:drizzle-zod`, `tc96-backend:bun-test-build`, `tc96-backend:bun-workspace`

**Consumes.**
- auth tables — `packages/infra/database/src/schemas/auth.ts:10-43`; users contract — `packages/core/users/package.json:6-10`
- test environment, lint rules — `plans/L1a-test-harness.md#provides`

### Provides

- Tables in `@tc96/database/schemas`, serial ids: `organizations { id, name, slug unique, createdAt }`;
  `members { id, organizationId → organizations, userId → users, role, archivedAt | null, createdAt; unique(organizationId, userId) }`;
  `invitations` (plugin table, no door); `sessions.activeOrganizationId → organizations, on delete set null`;
  `recordType` pgEnum `['task','agenda_entry','note','document']`;
  `records { id identity, type recordType, organizationId not null → organizations; unique(organizationId, id) }`.
- `@tc96/database/testing`: `seedWorkspaces(db): Promise<{ a: WorkspaceFixture; b: WorkspaceFixture }>`,
  `WorkspaceFixture = { organizationId; slug; ownerId; secondOwnerId; adminId; memberId; archivedId: number }`.
- `@tc96/workspaces/contract/query` (table-free): `workspaceRoles = ['owner','admin','member'] as const`,
  `MemberRole`; `workspaceFieldRules { name, slug }`; `slugSchema`, `RESERVED_SLUGS`; write inputs
  `createWorkspaceInput { name, slug }`, `renameWorkspaceInput { name }`, `memberRoleInput { role }`;
  `memberParams { id }`; helpers `suggestSlug(name): string | null`, `canManageWorkspace(role): boolean`,
  `canManageMember(actor: MemberRole, target: MemberRole, nextRole?: MemberRole): boolean` (`nextRole` for AC-55).
- `@tc96/workspaces/contract` (table-bound, type-only for the admin): `createWorkspaceBody`, `renameWorkspaceBody`,
  `memberRoleBody` built from the same rules; `workspaceResponse { id, name, slug }`;
  `memberResponse { id, role, archivedAt, user: { id, name, email } }`;
  `WorkspaceAccess = { status: 'first_access' } | { status: 'archived' } | { status: 'unresolved' } | { status: 'ready'; workspace: WorkspaceResponse; role: MemberRole }`.
- `@tc96/users`: `userFieldRules` and `userWriteInput` move to `contract/query.ts`; `user.ts` builds from them.
- `@tc96/records/contract`: `RecordType`, `RecordRef { type; id }`, `recordRefParams`,
  `Scope { organizationId: number; userId: number }`,
  `RecordAdapter { titles(db, scope, ids: number[]): Promise<Map<number, string>>; readable(db, scope, ids: number[]): Promise<Set<number>> }`.
- `@tc96/shared`: `richTextSchema` (Plate JSON), `isSqlState(error, code)` with 23505, 23503, 23514, `instantSchema`.

### Must hold

- Plugin tables as ADR-0001 §1; every domain table carries `organization_id not null` → `organizations` — ADR-0001 §2
- One `record_type` enum, in `records.ts` only; `records(organizationId, id)` unique — ADR-0002 §1, §4
- The activity subject is the one `type + id` pair without FK — ADR-0002 rule 3
- Slug 2–48, lowercase letters and digits in hyphen-separated groups, not reserved; name ≥ 2 after trim — AC-08, AC-09
- The rename input has no `slug`; no request schema carries a workspace key — AC-15, ADR-0001 §5, §6
- Write rules live once in `query.ts`; the table-bound schema takes its keys from them; helpers are pure and are the
  ones the server calls — ADR-0006 Decision
- Only an owner grants, changes or archives an owner; a `member` manages nothing — AC-55, AC-56

### Free to decide

Reserved-slug list, transliteration in `suggestSlug`, fixture names, file split inside `src/contract/`.

### Checks

- **C05** (AC-08) slug `a` refused, `ab` accepted, 48 chars accepted, 49 refused; `Ab`, `-ab`, `ab-`, `a--b`, `a_b` refused · `unit`
- **C06** (AC-09) each reserved slug is refused with the error on path `['slug']` · `unit`
- **C07** (AC-08) name `" a "` refused, `" ab "` accepted as `ab` · `unit`
- **C08** (AC-15) `renameWorkspaceInput` and `renameWorkspaceBody` refuse a body carrying `slug` · `unit`
- **C168** (AC-55, AC-56) `canManageMember`: owner on any target and any next role → true; admin on admin or member to admin or member → true; admin on an owner, or to `owner` → false; member on anything → false. `canManageWorkspace`: owner, admin true; member false · `unit`
- **I02** (—) every table exported by `@tc96/database`, now and later, outside the allowlist (users, auth tables,
  organizations, members, invitations) has `organization_id` not null with an FK to `organizations` · `unit`
- **I03** (—) no body, query or params schema of any `packages/core/*/src/contract/` has `organizationId`,
  `organization_id` or a workspace-selecting `slug` key · `unit`
- **I04** (—) the only `pgEnum('record_type'` is in `records.ts`, and no cross-cutting package's `src/` holds a record type name as a literal · `static`
- **I05** (—) no table declares two nullable FKs to different record tables, nor a `*_type`/`*_id` pair without FK, except `activity_events` (`record_type`/`record_id`), named in the test · `unit`
- **I46** (—) in every core package, now and later, each write input in `query.ts` and its table-bound door schema have equal key sets and give the same verdict on a fixture of valid and invalid bodies · `unit`
- **I47** (—) every `as const` vocabulary in a `query.ts` that a `pgEnum` also declares equals it (`workspaceRoles` and `members.role` first) · `unit`

### Surface, size, done

- **Surface:** `packages/infra/database/{src/schemas,src/testing.ts,drizzle,test}`, `packages/core/{workspaces,records,shared}/`, `packages/core/users/src/contract/`
- **Size:** about 300 lines; backend persistence family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
