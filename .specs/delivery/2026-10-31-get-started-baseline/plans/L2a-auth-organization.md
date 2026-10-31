---
layer: L2a
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L1c]
status: Approved
---

**Goal.** The api builds Better Auth with the organization plugin under the template's workspace rules and with every
plugin HTTP path closed, a cookie domain and an exact list of trusted origins.

**Skills.** `tc96-backend:bun-test-build`. No skill covers Better Auth; the layer leans on the organization plugin's
documentation and the current `createAuth`.

**Consumes.**
- `createAuth`, `createTestAuth` — `packages/core/auth/src/auth.ts:35-63`
- plugin tables — `plans/L1c-workspace-records-model.md#provides`

### Provides

- `createAuth(db, { secret: string; baseURL: string; cookieDomain?: string; trustedOrigins?: string[] }): Auth`
  with the organization plugin and `disabledPaths` holding every path the plugin registers.
- `createTestAuth(db, overrides?)` accepting the same options.
- Server-side `auth.api` organization calls stay usable by `@tc96/workspaces`.

### Must hold

- No organization created through the plugin; `creatorRole: 'owner'`; no organization deletion;
  `membershipLimit: 25`; member removal forbidden; last-owner demotion blocked — ADR-0001 §1
- Every `/api/auth/organization/*` path is in `disabledPaths`, derived from the plugin's own endpoints, not written by
  hand — ADR-0001 §7
- A 26th membership is refused by any path, archived members counted — AC-21
- The slug cannot change through any door — AC-15, ADR-0001 §6
- `cookieDomain` set turns on cross-subdomain cookies for that domain; absent keeps the cookie host-only;
  `trustedOrigins` is exactly what the caller passes — ADR-0004 (api)
- Users' `databaseHooks` keep parsing with the users contract — `packages/core/auth/src/auth.ts:35-63`

### Free to decide

Plugin hook placement, how the limit counts archived rows, how the path list is read from the plugin, fixtures.

### Checks

- **C21** (AC-21) through the server-side add-member call, a workspace with 24 members (3 archived) accepts a 25th; at
  25 a 26th is refused and the count stays 25 · `integration`
- **C22** (AC-15) an owner's `POST /api/auth/organization/update` with a new slug answers 404; the slug is unchanged · `integration`
- **C23** (AC-19) an owner's `POST /api/auth/organization/remove-member` answers 404; the membership remains · `integration`
- **C24** (AC-20) the server-side role update demoting the only active owner is refused; with two active owners it succeeds; the HTTP role path answers 404 · `integration`
- **I06** (—) every path of the plugin's endpoints answers 404 to a signed-in owner (create and delete organization
  included), while a server-side `auth.api` call used by `@tc96/workspaces` still works · `integration`

### Surface, size, done

- **Surface:** `packages/core/auth/`; widened by the owner on 2026-10-31: `packages/infra/database/src/schemas/auth.ts`
  and one `db:generate` migration, for the nullable `organizations.logo` and `organizations.metadata` columns the
  organization plugin requires. L2a resumes only after L1d merges, so migrations stay one at a time
- **Size:** about 220 lines; backend auth family; G3
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
