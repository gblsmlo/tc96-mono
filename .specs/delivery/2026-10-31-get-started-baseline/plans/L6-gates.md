---
layer: L6
delivery: 2026-10-31-get-started-baseline
owner: qa-engineer
depends: [L5]
status: Approved
---

**Goal.** The owner can approve the delivery: the security review is done, a fresh fork runs and passes its check
without storage, R2 works when configured, and the manual invariants are reported.

**Skills.** `tc96-core:test-review`, `tc96-core:http-review`, `tc96-e2e:playwright-review`

**Consumes.**
- every layer's checks; the E2E suite — `plans/L5-journeys.md#provides`
- env and storage wiring — `plans/L3a-api-conventions.md#provides`, `plans/L2g-storage-client.md#provides`

### Provides

- A delivery report: the G3 review outcome, the manual checks below with their output, and the `curl` evidence
  ADR-0001 and ADR-0004 ask for (a foreign id answering 404; `POST /api/auth/organization/update` with an owner's
  cookie and a new slug answering 404; `Set-Cookie` with and without `AUTH_COOKIE_DOMAIN`; a CORS preflight from the
  web and from another origin).
- README setup for a fresh fork: env files (web included), database, migrations, seed, dev, `test:e2e`, and the
  optional R2 steps.

### Must hold

- G3 of L3e (owner, 2026-11-01): the stored object's content type is only what the uploader declares (Bun signs `host`
  only), so confirm or download must not trust it; ids above the int4 range answer a generic 500 instead of 404/422
  across modules (bound path, query and body ids in the shared contracts); restrict the documents POST routes to a JSON
  body parser so multipart or urlencoded bodies are not read
- After the origin/main reconciliation (owner, 2026-11-01): scope the `packages/ui/src/**` lint override to the files that
  need it; fold the 156 hand-added theme lines in `packages/ui/src/styles/globals.css` into the registry reinstall or a
  non-generated stylesheet; check `packages/ui/src/chat/*` and `composer.tsx` against the registry's `chats-panel` and
  `rich-text-editor`; fix `apps/admin/README.md`, which still lists the removed `users` routes
- The `@tc96/ui` components kept from the owner's origin/main work (alert, alert-dialog, autocomplete, breadcrumb, command,
  context-menu, group, label, number-field, progress, radio-group, sidebar, tabs, toast, segmented-control, composer, chat)
  came from an earlier registry install, unedited; reconcile them with a registry reinstall so I45 reproduces them, or
  drop the ones the registry no longer ships (owner, 2026-11-01, main reconciliation)
- Admin auth proxy hardening, G3 of L4b (owner, 2026-10-31): forward the connecting client's address (never the client's own
  header); assert the `/api/auth/` prefix case-sensitively and reject `%2f`/`%5c`; copy back only an allow list of
  response headers (no CORS headers on the admin host); validate the guard's `path` as `^/(?![/\\])`; keep `createApiClient`
  and `serverEnv` out of the browser import graph (a server-only entry)
- Better Auth rate limits per client IP behind the admin proxy: the api reads the forwarded address the admin sets from the
  connecting peer (`advanced.ipAddress`) — G3 of L4b, ASVS 2.2.1 (owner, 2026-10-31)
- Stored bytes cannot escape the per-workspace quota: never-confirmed objects are removed (R2 lifecycle on pending keys or a
  sweep), upload URLs expire quickly, open reservations per member are capped, and an overwrite after confirm is
  bounded — G3 of L2h, ADR-0003 open questions Q14 and Q19 (owner, 2026-10-31)
- Deny by default, in order: with no session, malformed JSON answers 401, not 400 (Elysia parses before `transform`);
  for a signed-in user whose access is not `ready`, invalid input answers 403, not 422 (access is checked in `resolve`,
  after validation) — G3 of L3b round 1 (owner, 2026-10-31)
- I63 (L2a.2): root `bun run test` three runs in a row while another suite runs; and `seeds/workspaces.ts` still hashes
  with scrypt (owner, 2026-10-31)
- Measure C219 (L2a.2) on an idle machine: `packages/core/users` suite under 12 s, its seed test under 3 s (owner,
  2026-10-31)
- Better Auth's `/api/auth/*` answers (disabled organization paths as plain-text 404, its own 400/403 as `{message, code}`)
  are not problem+json; decide whether to wrap them or record the exception — G3 of L3b (owner, 2026-10-31)
- Consider a faster `createTestDb` (a migrated template or snapshot reused per run), since PGlite boot plus migrations
  costs about 2.2 s per test database — L2a.2 gap (owner, 2026-10-31)
- The testing-import ban also catches `testing.js` and other extensions (`'**/testing.*'`), and the boundary test plants
  files under per-run unique names or in a temporary copy, never fixed names in the real `src/` — G3 of L2a.1 (owner,
  2026-10-31)
- G3 by devops-security over L2a, L2b, L2d, L2g, L2h, L3a, L3b, L3e, L3g, L4a, L4b, including the closed plugin
  surface (gap Q24) and the overwrite after confirm (gap Q19) — `risk: security` in `contract.md`, ADR-0001 §7, ADR-0003
- G1 and G2 are not held here: each layer held them — SDD-PLAN-06
- No CI workflow is added; the gate is local — PRD Out of Scope (`.github` workflows), ADR-0008 open question
- The bucket's CORS allows `PUT` from the admin origin only — ADR-0003 Decision (where it lives: gap Q14)
- Admin follow-ups from the L4h/L4j reviews (owner, 2026-11-02): component tests that the agenda and note writes mark
  `['activity', ...]` stale; the links UI derives its per-type candidate lists and labels from `LINKABLE_TYPES` instead of
  literal `task`/`agenda_entry`; a document or note removal answered 404 keeps its pt-BR message visible after the
  refetch, with a test; drop the leftover `'English title'` assertion in the documents 503 test; merge the duplicate
  `describe-event` import in `activity-record-group.tsx`
- Applying a saved view whose tag was deleted sets `?tag=<gone id>` and shows "Todas" over an empty list: clear the tag
  when it is not in the catalog, with a test — L4i review (owner, 2026-11-02)
- A `test:pg` assertion that the users seed advances the identity sequence on Postgres (today proved only through the
  E2E prepare step) — L5 review (owner, 2026-11-02)

### Free to decide

Report format, the timing method for the README run (it also measures OBJ-1).

### Checks

- **C165** (AC-51) on a fresh clone with no `CLOUDFLARE_*` set and `docker compose up -d db`, `bun run check` passes · `manual`
- **C166** (AC-50) a fresh clone following only the README starts api, admin and web, and the seeded user signs in to the seeded workspace with records in every domain · `manual`
- **C167** (AC-54, AC-32, AC-63) with the four R2 variables set, a file uploaded on a task becomes available and downloads with the same bytes under `org/<id>/`; once L3g ships, removing it deletes the object from the bucket · `manual`
- **I42** (—) `curl -i -X OPTIONS` on a presigned URL answers the CORS headers for `Origin: <admin>` with `PUT`, and none for another origin · `manual`
- **I56** (—) `stat` on a real R2 object returns its byte size and on a missing key returns `null` (gap Q20) · `manual`

### Surface, size, done

- **Surface:** `README.md`, the delivery report
- **Size:** about 130 lines; qa family
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
