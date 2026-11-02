---
layer: L4c
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L4b]
status: Approved
---

**Goal.** A new user creates their workspace in one step, a user without access reads a clear no-access page, and a
member moves through the app shell, the settings area, the profile and the preferences.

**Skills.** `tc96-frontend:tanstack-router`, `tc96-frontend:tanstack-query`, `tc96-frontend:react-developer`,
`tc96-frontend:react-hook-form`, `tc96-tailwind:tailwind-build`

**Consumes.**
- guards, `toProblem`, surfaces — `plans/L4b-admin-foundation.md#provides`
- `POST /workspaces` — `plans/L3b-workspace-routes.md#provides`
- `slugSchema`, `suggestSlug` (table-free) — `plans/L1c-workspace-records-model.md#provides`

### Provides

- `/onboarding` (create form) and `/no-access` (message and logout), pt-BR.
- `AppShell` with a workspace nav reaching tasks, agenda, notes and documents, and a settings nav:
  Perfil, Preferências, Workspace, Membros, Tags.
- `/$slug/settings/profile` (name and e-mail, read-only) and `/$slug/settings/preferences`.
- `features/preferences`: `InterfacePreferences { theme: 'system'|'light'|'dark'; fontSize: 'small'|'default'|'large'; underlineLinks: boolean }`;
  `DEFAULT_INTERFACE_PREFERENCES`; `parseInterfacePreferences(raw: string | null): InterfacePreferences`;
  `applyInterfacePreferences(root, prefs): void`; a pre-hydration init script.

### Must hold

- Slug suggested from the name until the user edits the slug — AC-07
- Valid create lands on the workspace home; taken or reserved slug shows why on the slug field — AC-08, AC-09
- A user with a workspace never sees the form — AC-10
- Preferences apply at once and persist per device; default theme `system` — AC-44
- An unknown stored value resets only that preference — AC-45
- No display-name preference — PRD Out of Scope
- Settings nav: profile, preferences, workspace, members, tags, nothing client-specific; the profile shows name and
  e-mail read-only, with no way to change them — AC-49
- The onboarding form validates with `createWorkspaceInput` and suggests with `suggestSlug`, both from
  `@tc96/workspaces/contract/query` — ADR-0006 Decision
- Copy in pt-BR — PRD "User-facing language"

### Free to decide

Storage key name, shell layout, nav icons, how the init script stays in parity with `applyInterfacePreferences`.

### Checks

- **C125** (AC-07) typing `Ação Rápida` fills slug `acao-rapida`; after the user edits the slug, typing more in the name leaves it · `component`
- **C126** (AC-08) a valid submit navigates to `/<slug>`; a 1-char name shows a pt-BR error and sends nothing · `component`
- **C127** (AC-09) a 409 on `['slug']` and a 422 on `['slug']` each show a pt-BR message on the slug field · `component`
- **C128** (AC-10) `/onboarding` with access `ready` redirects to `/<slug>` · `unit`
- **C129** (AC-44) choosing `dark`, `large`, underline sets `.dark`, `data-font-size="large"`, `data-underline-links` at once, persists, and a reload restores them; fresh storage → `system`, `default`, off · `component`
- **C130** (AC-45) `{"theme":"neon","fontSize":"large"}` → theme `system`, fontSize `large`; invalid JSON → all defaults; blocked storage → applied for the session · `unit`
- **C131** (AC-49) the settings nav lists exactly the five entries in order; profile shows name and e-mail with no input · `component`
- **C132** (AC-11) `/no-access` shows the pt-BR message and a logout action, and renders no workspace data · `component`

### Surface, size, done

- **Surface:** `apps/admin/src/{routes/onboarding.tsx,routes/no-access.tsx,routes/_app/$slug/settings*,features/{workspaces,shell,preferences}}`, `apps/admin/src/styles`, `apps/admin/test`; widened by the owner
  on 2026-11-01 after review: the wiring in `apps/admin/src/features/auth/{api/app-context.ts,guards.ts,index.ts}`,
  `apps/admin/src/routes/__root.tsx` and `apps/admin/src/routes/_app/$slug.tsx`
- **Size:** about 300 lines; frontend family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
