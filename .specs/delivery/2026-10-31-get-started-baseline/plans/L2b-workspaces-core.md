---
layer: L2b
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L2a, L1g]
status: Approved
---

**Goal.** The api decides access, creates a workspace once per account, renames it and manages members through
`@tc96/workspaces`, with the owner and manager rules held in the repository.

**Skills.** `tc96-backend:drizzle-mutation`, `tc96-backend:drizzle-query`, `tc96-backend:bun-test-build`

**Consumes.**
- workspaces contract and helpers, `seedWorkspaces`, `Scope` — `plans/L1c-workspace-records-model.md#provides`
- `Auth` — `plans/L2a-auth-organization.md#provides`

### Provides

- `resolveWorkspaceAccess(db, { userId: number; activeOrganizationId: number | null }): Promise<WorkspaceAccess & { adopt?: number }>`
- `adoptWorkspace(db, { sessionId: string; organizationId: number }): Promise<void>`
- `createWorkspace(db, { userId; name; slug }): Promise<WorkspaceResponse | 'slug-taken' | 'already-has-workspace'>`
- The actor's role is read under the workspace lock, never passed by the caller (owner, 2026-10-31, G3 of L2b).
- `renameWorkspace(db, scope, { name }): Promise<WorkspaceResponse | 'not-found' | 'forbidden'>`
- `listMembers(db, scope): Promise<MemberResponse[]>` (archived included)
- `archiveMember` · `unarchiveMember(db, scope, { memberId }): Promise<MemberResponse | 'not-found' | 'forbidden' | 'last-owner'>`
- `updateMemberRole(db, scope, { memberId; role }): Promise<MemberResponse | 'not-found' | 'forbidden' | 'last-owner'>`
- Seed: one owner user with a known password in one workspace, plus an admin, a member and an archived member.

### Must hold

- Never calls `auth.api.leaveOrganization`; the membership-limit and last-owner checks read and write under one lock
  (the workspace row or an advisory lock), proved on real Postgres (`test:pg`) — G3 of L2a (owner, 2026-10-31)
- Access: no membership → `first_access`; only archived → `archived`; session's active membership or a single active
  one → `ready` (adopted into the session); several active, none matching → `unresolved` — ADR-0001 §4
- One workspace per account under concurrency; the creator is `owner` — AC-08, AC-10, ADR-0001 §4
- Another workspace's member answers `'not-found'` — ADR-0001 §3, AC-13
- Archive keeps the member's records and the first archive instant; never a delete — AC-17, AC-19
- The last active owner is never lowered nor archived; archived owners do not count — AC-20
- Only an owner grants `owner`, changes an owner's role or archives an owner; a `member` manages nothing; the refusal
  comes from `canManageMember` / `canManageWorkspace` — AC-55, AC-56, AC-16, ADR-0006 Decision
- No legal phase catalog is seeded on creation — AC-52

### Free to decide

Locking mechanism, how adoption writes the session, seed names (pt-BR, generic).

### Checks

- **I07** (—) the four access cases above, with `adopt` set only when the session had no active workspace · `unit`
- **C25** (AC-07) `suggestSlug("Ação Rápida & Cia")` → `acao-rapida-cia`; 60-char name → ≤ 48 chars with no trailing hyphen; `"!!!"` → `null` · `unit`
- **C26** (AC-08) a create makes one workspace, one `owner` membership and sets it active on the session · `integration`
- **C27** (AC-09) a create with a taken slug returns `'slug-taken'` and writes nothing · `integration`
- **C28** (AC-10) a second create by the same user returns `'already-has-workspace'`; two concurrent creates leave one workspace and one membership · `integration`
- **C29** (AC-17) archive sets `archivedAt`; a repeat keeps the first instant; the membership, the user and a task row the member created all remain · `integration`
- **C30** (AC-18) unarchive clears `archivedAt` and access resolves `ready` again · `integration`
- **C31** (AC-20) with one active owner and one archived owner, lowering or archiving the active one → `'last-owner'`; with two active owners, one owner lowers, then archives, the other · `integration`
- **C32** (AC-22) changing a member to `admin` then `member` is read back on the next resolve · `integration`
- **C33** (AC-13) archive, unarchive and role change on workspace B's member with A's scope return `'not-found'`; B unchanged · `integration`
- **C34** (AC-15, AC-16) rename by owner or admin trims and keeps the slug; by a `member` → `'forbidden'`, name unchanged; B's id under A's scope → `'not-found'` · `integration`
- **C35** (AC-50) the workspace seed passes the workspaces contract and resolves `ready` for its owner · `integration`
- **C173** (AC-55) an admin granting `owner`, changing an owner's role or archiving an owner → `'forbidden'`, unchanged; an owner doing each (two active owners) succeeds · `integration`
- **C174** (AC-56) a `member` archiving, unarchiving or changing a role → `'forbidden'`, nothing changes · `integration`

### Surface, size, done

- **Surface:** `packages/core/workspaces/`, `packages/infra/database/src/seeds`
- **Size:** about 300 lines; backend persistence family; G3
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
