---
layer: L4d
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L4c, L3f]
status: Approved
---

**Goal.** Owners and admins rename the workspace, manage members' roles and archive state within the owner rules, and
keep the tag catalog from the settings area; members see them read-only.

**Skills.** `tc96-frontend:tanstack-query`, `tc96-frontend:tanstack-router`, `tc96-frontend:react-developer`,
`tc96-frontend:react-hook-form`, `tc96-tailwind:tailwind-build`

**Consumes.**
- settings area, surfaces, `toProblem` — `plans/L4c-admin-shell-onboarding.md#provides`, `plans/L4b-admin-foundation.md#provides`
- workspace and members routes — `plans/L3b-workspace-routes.md#provides`; tags routes — `plans/L3f-cross-cutting-routes.md#provides`
- `canManageWorkspace`, `canManageMember`, `renameWorkspaceInput`, tag inputs (table-free) — `plans/L1c-workspace-records-model.md#provides`, `plans/L1g-tags-links-views-model.md#provides`

### Provides

- `/$slug/settings/workspace`, `/$slug/settings/members`, `/$slug/settings/tags`, pt-BR.
- Feature key factories rooted `['workspaces']`, `['members']`, `['tags']`, with `queryOptions` and mutation hooks.

### Must hold

- Name saved on leaving the field; slug shown read-only — AC-15
- A refused rename shows the permission surface and keeps the name — AC-16
- Archive and restore, never delete — AC-17, AC-18, AC-19
- The last active owner's refusal is shown and the role kept — AC-20
- Role choices and archive actions offered per `canManageMember`: owners act on anyone, admins never on an owner nor
  grant `owner`, members on no one; a 403 shows the permission surface — AC-22, AC-55, AC-56, ADR-0006 Decision
- Tag catalog changes by owner and admin; duplicates explained — AC-39, AC-40
- Each mutation invalidates its own feature's keys — ADR-0005 §3, §4

### Free to decide

Confirmation copy, optimistic updates or not, row layout from the patterns.

### Checks

- **C133** (AC-15) blur with a new name sends one rename and shows the saved name; blur unchanged sends nothing; blank → pt-BR error, nothing sent; slug is not an input · `component`
- **C134** (AC-16, AC-48) as `member`, a rename answered 403 shows the permission message and the field returns to the stored name · `component`
- **C135** (AC-17, AC-18) archive asks confirmation, then the row shows "Arquivado" and a "Restaurar" action; restore returns it to active · `component`
- **C136** (AC-19) no member row offers a delete or remove action, for any role · `component`
- **C137** (AC-20) a 409 `last-owner` on lowering or archiving an owner shows a pt-BR message and the row keeps `owner` and active · `component`
- **C138** (AC-22) as owner, the role select of a member offers owner, admin, member, and a change shows the new role · `component`
- **C139** (AC-39) as admin, create, rename and remove a tag update the list; as `member` the list shows with no edit actions · `component`
- **C140** (AC-40) a 409 on create shows "Essa tag já existe" (or the copy chosen) and no row is added · `component`
- **C203** (AC-55) as admin, an owner's row has no role select and no archive action, and no select offers `owner`; a 403 shows the permission surface · `component`
- **C204** (AC-56) as `member`, no row offers a role select, archive or restore · `component`
- **I36** (—) each of the three key factories roots at its feature and holds every server-function input; a successful mutation marks its feature's queries invalid · `component`

### Surface, size, done

- **Surface:** `apps/admin/src/{routes/_app/$slug/settings.*,features/{workspaces,tags}}`, `apps/admin/test`
- **Size:** about 300 lines; frontend family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
