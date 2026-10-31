---
layer: L4a
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L3a, L1b]
status: Approved
---

**Goal.** A visitor signs up and logs in on the public web and is sent to the admin path they asked for, never
outside the admin.

**Skills.** `tc96-frontend:react-developer`, `tc96-frontend:react-hook-form`, `tc96-frontend:react-structure`,
`tc96-tailwind:tailwind-build`, `tc96-backend:bun-test-build`

**Consumes.**
- Better Auth on `/api/auth/*`, CORS for `WEB_URL` — `plans/L3a-api-conventions.md#provides`
- design-system packages — `plans/L1b-design-system.md#provides`
- web env and test script — `plans/L1a-test-harness.md#provides`

### Provides

- Pages `/login` and `/signup` as React islands, pt-BR.
- `authClient = createAuthClient({ baseURL: PUBLIC_API_URL })`.
- `adminRedirectTarget(redirect: string | null, adminUrl: string): string`.

### Must hold

- After sign-in or sign-up, follow `?redirect=` only when it resolves to `PUBLIC_ADMIN_URL`'s origin (port included);
  otherwise the admin's home — ADR-0004 (web), AC-02, AC-03
- Valid sign-up signs the user in and lands on the admin — AC-04
- The web owns no other auth screen; the admin has none — ADR-0004 (web, admin)
- Copy in pt-BR — PRD "User-facing language" (owner, 2026-10-31)

### Free to decide

Form layout, field-level messages, which parttens patterns compose the pages, password rule beyond the api's.

### Checks

- **C114** (AC-02, AC-03) `adminRedirectTarget`: `/tasks?x=1` and `<admin origin>/tasks` → that admin URL;
  `http://evil.example/x`, admin host on another port, `//evil.example`, `javascript:alert(1)`, `''`, `null`, `http://[`
  → admin home · `unit`
- **C115** (AC-04) signup island: valid name, e-mail, password → calls sign-up then navigates to the admin home;
  invalid e-mail or empty name → pt-BR field error and no call; an api error → pt-BR form message · `component`
- **C116** (AC-02) login island with `?redirect=/agenda` → after success navigates to `<admin>/agenda`; wrong password → pt-BR message, no navigation · `component`
- **I28** (—) `apps/web/src/pages` has `login` and `signup`; `apps/admin/src/routes` has no `login`, `signup`, `sign-in` or `auth` page · `static`

### Surface, size, done

- **Surface:** `apps/web/src`, `apps/web/test`, `apps/web/astro.config.mjs`
- **Size:** about 250 lines; frontend family; G3 (credentials, redirect)
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
