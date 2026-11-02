---
delivery: 2026-10-31-get-started-baseline
prd: [.specs/PRD.md, .specs/PRD-amendment-2026-10-31-baseline-gaps.md]
adr: [0001-workspace-tenancy, 0002-record-references, 0003-file-storage, 0004-auth-topology, 0005-admin-data-flow, 0006-table-free-runtime-contract, 0007-parttens-registry-output, 0008-test-tooling-levels]
trunk: main
branch: feat/2026-10-31-get-started-baseline
status: Approved
---

### 1. From the outside

| Door | Who goes through it | Serves |
| --- | --- | --- |
| Public web (Astro, `/login`, `/signup`), pt-BR | visitor, end user | CAP-1 |
| Admin (TanStack Start, `/onboarding`, `/no-access`, `/$slug/...`), pt-BR | end user: owner, admin, member | CAP-2 to CAP-16 |
| HTTP API (Elysia, `/api/auth/*` minus the closed organization paths, domain routes, `/health`, OpenAPI) | web browser (auth only), admin server functions | every CAP |
| Command line (`bun run dev/check/test/test:pg/test:e2e/db:*`, `bunx @tc96/parttens add`) | developer forking the template | CAP-17 to CAP-19 |

Outside the code: Postgres (docker compose `db`; PGlite in `bun run test`), Cloudflare R2 bucket (optional), the
browser (cookie, `localStorage`), the parttens registry, each app's `.env`.

### 2. Vocabulary

| Term | Meaning | Source |
| --- | --- | --- |
| workspace | a Better Auth organization; one per account; `slug` fixed at creation | ADR-0001 §1, §6; AC-08, AC-10 |
| slug | 2 to 48 chars, lowercase letters and digits in hyphen-separated groups, not reserved, unique | AC-08, AC-09 |
| role | `owner` · `admin` · `member`; `owner` and `admin` manage; only an `owner` grants, changes or archives an owner; a `member` manages nothing | AC-15 to AC-22, AC-55, AC-56 |
| last active owner | the only owner whose membership is not archived; never lowered nor archived | AC-20 |
| archived member | membership with `archivedAt`; keeps its records; no access; never deleted | AC-17 to AC-19 |
| membership limit | 25 memberships per workspace, archived ones included | AC-21 |
| access decision | `first_access` · `archived` · `ready` · `unresolved` | ADR-0001 §4; AC-06, AC-11, AC-12 |
| scope | `{ organizationId: number; userId: number }`, taken from the session only | ADR-0001 §3, §5 |
| record type | `task` · `agenda_entry` · `note` · `document`; the one registry | ADR-0002 §1 |
| record ref | `{ type: RecordType; id: number }` | ADR-0002 §5 |
| task visibility | `workspace` (default; every active member reads) · `restricted` (creator and assignee only) | AC-25 |
| task writers | creator and assignee change a task and its checklist; creator only: visibility, assignee, archive | AC-25, AC-26, AC-29 |
| task type | `call` Ligação · `email` E-mail · `meeting` Reunião · `follow_up` Acompanhamento · `internal_activity` Atividade interna · `other` Outro (default) | AC-57 |
| task status | `pending` Pendente (default) · `in_progress` Em andamento · `completed` Concluída · `canceled` Cancelada | AC-58 |
| task priority | `low` Baixa · `medium` Média · `high` Alta · `urgent` Urgente, or none (default) | AC-59 |
| overdue | deadline (`dueAt`) before now and status neither `completed` nor `canceled` | AC-28, AC-58 |
| recurrence | frequency `daily` · `weekdays` · `weekly` · `monthly` · `yearly`, interval ≥ 1, optional end; stored only | AC-23 |
| reminder offsets | minutes before the task, each > 0; stored only | AC-23 |
| agenda and note writers | every active member reads; the organizer changes or cancels an entry; the author changes or deletes a note | AC-60, AC-62 |
| cancelled entry | agenda entry with `cancelledAt`; still opens | AC-30 |
| document | kind `file` · `link`; status `pending` · `available`; `available` only after confirm finds the stored object; no trail of its own; removed only by its uploader | AC-32, AC-33, AC-61, AC-63; ADR-0003 |
| quota | 5 GiB = 5 × 1024³ bytes per workspace, counted on stored bytes of available files of every member (archived included); pending uploads and links excluded; exactly 5 GiB accepted | AC-36; ADR-0003 |
| activity event | actor, instant, action, `changes: { field, from, to }[]`, optional document name; subjects `task`, `agenda_entry`, `note`; append-only, kept when its record is deleted (`record_type` + `record_id` with no FK, written only by `recordActivity`) | AC-38, AC-61, AC-62; ADR-0002 rule 3 |
| deletion | only a document, a note, a link and a saved view are ever deleted; a task is archived, an agenda entry cancelled | ADR-0002 rule 6; AC-27, AC-30, AC-62 to AC-65 |
| tag name | trimmed, inner whitespace collapsed, case-folded for uniqueness; tags on tasks and agenda entries only | AC-40, AC-41 |
| link | a task or agenda entry to another, same workspace, one per pair, never to itself; shown only to who reads both ends | AC-42, AC-64; ADR-0002 §4 |
| saved view | name, collection (`task`, `agenda_entry`, `note`), configuration `{ filters, sort, layout }`; seen, renamed and deleted only by the member who saved it | AC-43, AC-65 |
| preferences | `theme` `system`·`light`·`dark` (default `system`), `fontSize` `small`·`default`·`large`, `underlineLinks` (default off), per device | AC-44, AC-45 |
| surfaces | error (with retry), not-found (one neutral line, back to list), permission, no-access page | AC-11, AC-46 to AC-48 |
| problem body | `{ type, title, status, detail?, errors?: { path: string[]; message }[] }`, `application/problem+json`, English | ADR-0005 §6 |
| client statuses | 401 no session · 403 not ready, role, author or creator-only (`forbidden`, `creator-only`) · 404 missing, other workspace or unreadable · 409 `slug-taken`, `already-has-workspace`, `last-owner`, `duplicate`, `quota-exceeded`, `already-available`, `upload-missing`, `upload-limit` (L6.1) · 422 validation · 502 `storage-failed` · 503 `storage-unavailable` | ADR-0001 §5; ADR-0003; AC-09, AC-20, AC-36, AC-63 |
| expected outcome | a repository answers a known failure as a string value, never a throw; another workspace's row is `'not-found'` | ADR-0001 §3 |
| table-free runtime contract | a core package's `contract/query.ts`: read schemas, write field rules and write schemas, pure helpers; the only part the browser imports | ADR-0006 |
| client vocabulary | `lemind`, lawsuit/`Processo`, matter/`Caso`, legal phases, contacts person/company, sensitive-data | AC-52 |

### 3. Starting point

- `packages/core/auth/src/auth.ts:35-63`: `createAuth` with no organization plugin and no cookie domain.
- `packages/infra/database/src/schemas/index.ts:2-3`: only `users` and `auth` tables.
- `packages/core/users/package.json:6-10`, `src/repository.ts:7-8`: contract exports and expected outcomes as values.
- `packages/infra/database/src/testing.ts:12-21`, `package.json:24`: PGlite plus `createPostgresTestDb` and `test:pg`.
- `apps/api/src/index.ts:11-18`, `app.ts:33-69`: composition root and app without cors, openapi or workspace.
- `apps/admin/test/build.test.ts:19-26`: table markers in `.output/public` fail the build test.
- `apps/web/src/pages/index.astro:11`, `package.json:6-11`: placeholder web, no test script.
- `vite.config.ts`: lint block with no design-system layer rules; contract override for `@tc96/users` only.
- SOURCE to port from: `lemind-mono` per triage S4 to S10 facts, onto S16's rules.

### 4. Layers

G1 and G2 hold on every layer's pull request, from L1a on. G3 on the layers marked †.

Every layer's Surface also covers `bun.lock`, and the workspace `package.json` files where it adds or catalogs a
dependency: the lockfile changes whenever a package is added (owner, 2026-10-31, after the L1a and L2g reviews).
A layer that creates a package also owns its scaffolding: `package.json`, `tsconfig.json`, `README.md` and the
`src/index.ts` barrel (owner, 2026-10-31, after the L1d review).
A layer that adds a contract also adds its rows to the shared parity test
`packages/core/shared/test/contracts.test.ts` (I46, I47) (owner, 2026-10-31, after the L1e review).
Where a Surface lists `packages/infra/database/src/seeds`, the layer writes only `seeds/<its domain>.ts` and adds its own
line to `seeds/index.ts` and `seeds/run.ts`; layers sharing that folder run side by side, and the orchestrator merges
those shared lines (owner, 2026-10-31).
A cross-cutting layer that needs a record-type constant (I04 bans the literals in its `src/`) adds it to the registry,
`packages/core/records/src/contract/query.ts` (as `ACTIVITY_SUBJECT_TYPES` was), with its parity row (owner, 2026-10-31,
L2h gap).
An admin layer that adds routes also owns the generated `apps/admin/src/routeTree.gen.ts` (owner, 2026-10-31).
An admin layer that fills a record page's slot (record group, row action) also owns the mount lines in that record's
`apps/admin/src/routes/_app/$slug/<collection>/$id.tsx` (owner, 2026-11-02, after the L4g review).
An api layer that adds modules also owns their import and `.use(...)` lines in `apps/api/src/app.ts` (owner, 2026-11-01,
after the L3d review).
L6.1 may touch the id lines of every core `contract/query.ts` and `records/src/contract/record.ts`; L6.3 may touch the
`seedWorkspace` call lines in the tests that seed workspaces (owner, 2026-11-02, L6 split).
Faster cycles (owner, 2026-11-01): before review, G1 and G2 run on the packages the layer changed (lint over the whole
repo); the full `run-gates` runs once, at delivery, after the feature branch is merged in. A fix round that closes only
low findings is re-checked by the contract review alone, without a second G3.
The reference project already has tests for the same capabilities (`lemind-mono/apps/{api,admin,web}/test`,
`lemind-mono/packages/core/*/test`): a layer starts from them, ports and adapts them to this delivery's rules and check
IDs, and writes new tests only where none exist (owner, 2026-11-01).

| Layer | Goal | Owner | Depends on | File | Status | PR |
| --- | --- | --- | --- | --- | --- | --- |
| L1a | test environment, DOM preload, lint direction and vocabulary scan every later gate runs in | backend-developer | — | `plans/L1a-test-harness.md` | merged | [#3](https://github.com/gblsmlo/tc96-mono/pull/3) |
| L1b | every parttens pattern installed in five design-system packages, generated and never hand-edited | frontend-developer | L1a | `plans/L1b-design-system.md` | merged | [#7](https://github.com/gblsmlo/tc96-mono/pull/7) |
| L1c | workspace, membership and `records` tables; workspaces, records, shared contracts; table-free runtime surface | backend-developer | L1a | `plans/L1c-workspace-records-model.md` | merged | [#4](https://github.com/gblsmlo/tc96-mono/pull/4) |
| L1d | task and checklist tables and the tasks contract | backend-developer | L1c | `plans/L1d-tasks-model.md` | merged | [#6](https://github.com/gblsmlo/tc96-mono/pull/6) |
| L1e | agenda and notes tables and contracts | backend-developer | L1d | `plans/L1e-agenda-notes-model.md` | merged | [#8](https://github.com/gblsmlo/tc96-mono/pull/8) |
| L1f | documents and activity tables and contracts | backend-developer | L1e | `plans/L1f-documents-activity-model.md` | merged | [#9](https://github.com/gblsmlo/tc96-mono/pull/9) |
| L1g | tags, links and saved-views tables and contracts | backend-developer | L1f | `plans/L1g-tags-links-views-model.md` | merged | [#11](https://github.com/gblsmlo/tc96-mono/pull/11) |
| L2a † | Better Auth organization plugin with its HTTP paths closed, cookie domain, trusted origins | backend-developer | L1c | `plans/L2a-auth-organization.md` | merged | [#10](https://github.com/gblsmlo/tc96-mono/pull/10) |
| L2a.1 † | fast lane: test-only fast password hashing in `createTestAuth` and the seed's tests, production keeps scrypt | backend-developer | L2a | `plans/L2a.1-fast-test-auth.md` | merged | [#12](https://github.com/gblsmlo/tc96-mono/pull/12) |
| L2a.2 | fast lane: the users seed test and other user-seeding tests hash with the fast test hasher, no timeout raised | backend-developer | L2a.1 | `plans/L2a.2-fast-test-users.md` | merged | [#16](https://github.com/gblsmlo/tc96-mono/pull/16) |
| L2b † | access decision, workspace creation, rename and member management with owner rules | backend-developer | L2a, L1g | `plans/L2b-workspaces-core.md` | merged | [#13](https://github.com/gblsmlo/tc96-mono/pull/13) |
| L2c | record registry writes and the activity trail | backend-developer | L1g | `plans/L2c-records-activity-core.md` | merged | [#17](https://github.com/gblsmlo/tc96-mono/pull/17) |
| L2d † | task repository with visibility, writers, fields and archive | backend-developer | L2c | `plans/L2d-tasks-repository.md` | merged | [#21](https://github.com/gblsmlo/tc96-mono/pull/21) |
| L2e | task checklist repository | backend-developer | L2d | `plans/L2e-task-checklist.md` | merged | [#32](https://github.com/gblsmlo/tc96-mono/pull/32) |
| L2f | agenda and notes repositories | backend-developer | L2c | `plans/L2f-agenda-notes-repository.md` | merged | [#19](https://github.com/gblsmlo/tc96-mono/pull/19) |
| L2g † | optional R2 storage client with `stat` | backend-developer | L1a | `plans/L2g-storage-client.md` | merged | [#5](https://github.com/gblsmlo/tc96-mono/pull/5) |
| L2h † | documents repository: reserve, confirm on stored bytes, workspace quota, read through target | backend-developer | L2c, L2g | `plans/L2h-documents-repository.md` | merged | [#25](https://github.com/gblsmlo/tc96-mono/pull/25) |
| L2i | tag catalog and tag applications | backend-developer | L2c | `plans/L2i-tags-repository.md` | merged | [#20](https://github.com/gblsmlo/tc96-mono/pull/20) |
| L2j | record links and saved views, with their removal | backend-developer | L2c | `plans/L2j-links-views-repository.md` | merged | [#26](https://github.com/gblsmlo/tc96-mono/pull/26) |
| L3a † | api conventions, env, auth wiring, CORS, optional storage in the composition root | backend-developer | L2a, L2g | `plans/L3a-api-conventions.md` | merged | [#14](https://github.com/gblsmlo/tc96-mono/pull/14) |
| L3b † | `workspace` macro and the workspaces, members and me routes | backend-developer | L3a, L2b | `plans/L3b-workspace-routes.md` | merged | [#18](https://github.com/gblsmlo/tc96-mono/pull/18) |
| L3c | tasks and checklist routes | backend-developer | L3b, L2e | `plans/L3c-tasks-routes.md` | merged | [#36](https://github.com/gblsmlo/tc96-mono/pull/36) |
| L3d | agenda and notes routes | backend-developer | L3b, L2f | `plans/L3d-agenda-notes-routes.md` | merged | [#27](https://github.com/gblsmlo/tc96-mono/pull/27) |
| L3e † | documents routes over the optional storage | backend-developer | L3b, L2h | `plans/L3e-documents-routes.md` | merged | [#34](https://github.com/gblsmlo/tc96-mono/pull/34) |
| L3f | adapter registry, activity and tags routes | backend-developer | L3c, L3d, L3e, L2i | `plans/L3f-cross-cutting-routes.md` | merged | [#38](https://github.com/gblsmlo/tc96-mono/pull/38) |
| L3i | links and saved-views routes, with removal and rename | backend-developer | L3f, L2j | `plans/L3i-links-views-routes.md` | merged | [#44](https://github.com/gblsmlo/tc96-mono/pull/44) |
| L3g † | document removal: stored object first, then row and event, route | backend-developer | L3e, L3f | `plans/L3g-document-removal.md` | merged | [#42](https://github.com/gblsmlo/tc96-mono/pull/42) |
| L3h | note deletion with its trail kept, route | backend-developer | L3d, L3f | `plans/L3h-note-deletion.md` | merged | [#40](https://github.com/gblsmlo/tc96-mono/pull/40) |
| L4a † | web login and signup islands with the admin redirect rule | frontend-developer | L3a, L1b | `plans/L4a-web-auth.md` | merged | [#15](https://github.com/gblsmlo/tc96-mono/pull/15) |
| L4b † | admin data flow, guards, auth proxy, logout and page-state surfaces | frontend-developer | L3b, L1b | `plans/L4b-admin-foundation.md` | merged | [#23](https://github.com/gblsmlo/tc96-mono/pull/23) |
| L4b.1 | fast lane: admin tests never unregister the shared DOM, so any file order passes | frontend-developer | L4b | `plans/L4b.1-admin-test-isolation.md` | merged | [#24](https://github.com/gblsmlo/tc96-mono/pull/24) |
| L4c | onboarding, no-access, app shell, settings nav, profile, preferences | frontend-developer | L4b | `plans/L4c-admin-shell-onboarding.md` | merged | [#35](https://github.com/gblsmlo/tc96-mono/pull/35) |
| L4d | workspace, members and tags settings screens | frontend-developer | L4c, L3f | `plans/L4d-workspace-settings.md` | merged | [#41](https://github.com/gblsmlo/tc96-mono/pull/41) |
| L4e | task list and task screens | frontend-developer | L4c, L3c | `plans/L4e-tasks-screens.md` | merged | [#39](https://github.com/gblsmlo/tc96-mono/pull/39) |
| L4f | agenda and notes screens | frontend-developer | L4c, L3d | `plans/L4f-agenda-notes-screens.md` | merged | [#37](https://github.com/gblsmlo/tc96-mono/pull/37) |
| L4g | documents group on tasks and agenda entries | frontend-developer | L4e, L4f, L3e | `plans/L4g-documents-group.md` | merged | [#43](https://github.com/gblsmlo/tc96-mono/pull/43) |
| L4h | activity, links and tags groups on records | frontend-developer | L4e, L4f, L3f, L3i | `plans/L4h-activity-links-tags-groups.md` | merged | [#46](https://github.com/gblsmlo/tc96-mono/pull/46) |
| L4i | tag filter and saved views on collections | frontend-developer | L4h, L3i | `plans/L4i-views-tag-filter.md` | merged | [#47](https://github.com/gblsmlo/tc96-mono/pull/47) |
| L4j | remove-document and delete-note actions | frontend-developer | L4g, L4f, L3g, L3h | `plans/L4j-removal-actions.md` | merged | [#45](https://github.com/gblsmlo/tc96-mono/pull/45) |
| L5 | journeys across web, admin and api, the seed acceptance, E2E isolation | qa-engineer | L4a to L4j | `plans/L5-journeys.md` | merged | [#48](https://github.com/gblsmlo/tc96-mono/pull/48) |
| L6.1 † | fast lane: api hardening — bounded ids, deny-by-default order, JSON-only documents POST, untrusted content type, rate limit by forwarded address, upload cap, sweep and overwrite bound, Better Auth error exception recorded | backend-developer | L5 | `plans/L6.1-api-hardening.md` | merged | [#57](https://github.com/gblsmlo/tc96-mono/pull/57) |
| L6.2 † | fast lane: admin auth proxy and guard hardening, server-only api client and env, L4h/L4i/L4j follow-ups, admin README | frontend-developer | L5 | `plans/L6.2-admin-hardening.md` | merged | [#50](https://github.com/gblsmlo/tc96-mono/pull/50) |
| L6.3 | fast lane: root `bun run test` green under load (I63), fast hasher in `seedWorkspace`, testing-import ban and boundary test, `test:pg` identity sequence, faster `createTestDb` | backend-developer | L5 | `plans/L6.3-test-infrastructure.md` | merged | [#49](https://github.com/gblsmlo/tc96-mono/pull/49) |
| L6.4 | fast lane: `@tc96/ui` reconciled with the registry — scoped lint exception, theme lines out of generated `globals.css`, kept components reinstalled or listed as hand-kept | frontend-developer | L6.3 | `plans/L6.4-design-system-reconciliation.md` | merged | [#56](https://github.com/gblsmlo/tc96-mono/pull/56) |
| L6.5 † | fast lane: app-wide JSON-only bodies outside `/api/auth/*` (415) and a bounded Better Auth `image`, from the final G3 | backend-developer | L6.1, L6.2, L6.3, L6.4 | `plans/L6.5-final-g3-fixes.md` | merged | [#58](https://github.com/gblsmlo/tc96-mono/pull/58) |
| L6 | security review, fresh-fork check, R2 and manual invariants | qa-engineer | L5, L6.1, L6.2, L6.3, L6.4, L6.5 | `plans/L6-gates.md` | running | — |

### 5. Order

L1a → (L1b ∥ L1c) · L1c → L1d → L1e → L1f → L1g, one at a time because each writes a migration · L2a and L2g after
L1c and L1a; L2b after L2a and L1g; L2c after L1g; then L2d, L2f, L2i, L2j in parallel and L2h after L2g too; L2e
after L2d · L3a after L2a and L2g; L3b after L3a and L2b; L3c, L3d, L3e in parallel; L3f after them; then L3i, L3g,
L3h in parallel · L4a after L3a; L4b after L3b; L4c; then L4d, L4e, L4f in parallel; L4g and L4h; L4i; L4j after L3g and L3h · L5 · L6.1 ∥ L6.2 ∥ L6.3, then L6.4 after L6.3 (both change the lint
block of `vite.config.ts`) · L6.

| Pull request | From → into | Merged when |
| --- | --- | --- |
| one per layer | `feat/2026-10-31-get-started-baseline-<layer>` → `feat/2026-10-31-get-started-baseline` | its checks green, G1 and G2 pass, review `met` (and G3 where †) |
| the delivery | `feat/2026-10-31-get-started-baseline` → `main` | every `AC-*` of `contract.md` proved on the feature branch, L5 and L6 green, owner approves |

### 6. Risks and open gaps

- ADR-0004 says `trustedOrigins` is exactly `[WEB_URL, ADMIN_URL]`, but Better Auth always adds the api's own origin, and
  L3a's test pins `[api origin, WEB_URL, ADMIN_URL]`. ADR-0004 needs a superseding note that records it — decides:
  software-architect (G3 of L3a).

- For the next delivery (invitations, adding members): the 25-member limit has no door in this one; the layer that
  adds a membership must count it under `lockWorkspace`, not rely on Better Auth's `membershipLimit` (G3 of L2b).

- Deletion follows ADR-0002 rule 6: only documents (L3g, ADR-0003's order), notes (L3h), links and saved views
  (L3i) are deleted; no door deletes a task or an agenda entry (AC-27, AC-30), checked by the `DELETE` allowlist I50.
- Activity keeps `record_type` + `record_id` with no FK (ADR-0002 rule 3 exception), so a deleted note's trail stays;
  its integrity rests on `recordActivity`'s guarded insert and on `@tc96/activity` being its only writer (L2c).
- The quota is checked at confirm on stored bytes under a per-workspace lock (C180), so concurrent uploads cannot
  pass 5 GiB, which settles the amendment's assumption on concurrent uploads.
- Closed: Q1 to Q9 and Q15 by the amendment; Q10 by ADR-0001 §7; Q11 by ADR-0006; Q13 by ADR-0003; Q17 by ADR-0003
  (removal) and ADR-0002 rule 6; Q18 by ADR-0002 rule 3; Q26 (the amendment is `Approved`); `staleTime` 30 000 ms by
  the owner. ADR-0003's vocabulary gap is closed by `upload-missing` and `storage-failed` above; ADR-0007's L1b
  wording gap by L1b's "scoped config exception".

Open gaps:

- Q12 (ADR-0005) Does a thrown problem keep `status` and `errors` across server-function serialization? —
  frontend-developer, by I35 in L4b
- Q14 (ADR-0003) How never-confirmed objects are removed, and where the bucket's CORS rule lives. — devops-security **Answered 2026-11-02 (owner):** a sweep in the api removes never-confirmed reservations and objects past expiry (L6.1); the bucket CORS rule is set on the bucket and verified by I42 (L6).
- Q16 (ADR-0004) Do target browsers accept `Domain=<name>.localhost` on the opt-in hosts? — qa-engineer, in L5 **Answered 2026-11-02:** `E2E_LOCALHOST_NAME=tc96 bun run test:e2e` (`tc96.localhost`, `app.tc96.localhost`, `api.tc96.localhost`, `AUTH_COOKIE_DOMAIN=tc96.localhost`) passed C161–C163 in Chromium, 3/3; other browsers not tried; not gated.
- Q19 (ADR-0003) Does an overwrite after confirm, through a still-valid PUT URL, need a bound? — devops-security, in L6 **Answered 2026-11-02 (owner):** yes — short-lived upload URLs, and the quota counts the stored object size after an overwrite (L6.1).
- Q20 (ADR-0003) What `S3File.stat()` throws for a missing key, which `stat(key)` maps to `null`. —
  backend-developer in L2g, confirmed against R2 in L6
- Q21 (ADR-0006) Does oxlint's `no-restricted-imports` accept a negated group, or must the admin override list every
  core package by name? — backend-developer in L1a, by a planted-import check
- Q22 (ADR-0007) Are `packages/ui/src` and `packages/utils/src` registry output too? — frontend-developer in L1b
- Q23 (ADR-0007) Can the parttens CLI reinstall non-interactively, so the no-hand-edit check runs as a script? —
  frontend-developer in L1b
- Q24 (ADR-0001) The closed plugin surface, and whether any other `/api/auth/*` path needs the same treatment. —
  devops-security, in L6
- Q25 (ADR-0008) Should `test:e2e` later run in an automatic gate? — devops-security, with qa-engineer
- Q27 (AC-29 vs ADR-0002 rule 6 invariant) Removing a checklist item is `DELETE /tasks/:id/checklist/:itemId` (L3c),
  but ADR-0002's allowlist fails any `DELETE` under tasks, though the item is not a record and no task is deleted.
  Add that path to the allowlist, or must the item's removal use another method? I50 lists it until answered. —
  software-architect
