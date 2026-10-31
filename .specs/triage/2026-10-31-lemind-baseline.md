---
request: "o projeto lemind-mono é um projetoque avancou na base do tc96 com funcionalidades que espero ter default no tc96 como get started. Seu objetivo é analisar a estrutura criada para Tasks, Agenda, Workspace, Organization, Notes, Documents, Infra (database, env, observability, storage), estrutura de admin e api e web. principalmente sobre a suas responsabilidades para atualizar o tc96 com essaestrutura e decisoes que foram tomadas fora com objetivo em otimizar futuros projetos"
date: 2026-10-31
route: amendment
---

SOURCE = `../lemind-mono` (fork of this template, 50 commits, 2026-10-30). TARGET = this repo (`tc96-mono`).
Paths below without a prefix are relative to the repo named in the fact. TARGET has no `.specs/` record
(no PRD, no ADR, no delivery plan); the record read was both `AGENTS.md` files and `lemind-mono/docs/plans/*.md`.

### Slices

| # | Axis | Slice | Entities · capabilities | Answer | Source | Verdict | Next step |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S1 | product | The tc96 get-started ships a workspace (Better Auth organization) with onboarding, members and workspace settings by default | Workspace · Member · Invitation · onboarding, rename, archive member, access decision | TARGET promises nothing (no PRD); SOURCE built it from a plan still marked draft | record: lemind-mono/docs/plans/workspace.md:3 · code: lemind-mono/packages/core/workspaces | product-decision | plan · product-manager, PRD (TARGET has none) |
| S2 | product | The tc96 get-started ships Tasks, Agenda, Notes and Documents, with activity trail, tags, record links and saved views, as default domains | Task · AgendaEntry · Note · Document · ActivityEvent · Tag · RecordLink · SavedView | not promised in TARGET; SOURCE has all of them | code: lemind-mono/packages/core/* | product-decision | plan · product-manager, PRD |
| S3 | product | Lemind's own domains — legal (Casos, Processos, phases, calendar), contacts (people, companies), sensitive-data crypto — stay out of the template `(inferred)` | Lawsuit · Matter · Person · Company · SensitiveData | the generic packages import them today, so leaving them out is a cut, not a copy | code: lemind-mono/packages/core/*/package.json | product-decision | plan · product-manager, PRD Out of Scope |
| S4 | backend | Core packages for tasks, agenda, notes, documents, activity, tags, links, saved-views and shared, free of the legal and contacts domains | core package · contract · repository · activity | exist in SOURCE as `contract.ts` + `repository.ts` + `activity.ts`; four depend on `@lemind/legal`, saved-views on contacts | code: lemind-mono/packages/core/tasks/src/index.ts:1-4 | build | plan · spec-writer, delivery plan |
| S5 | backend | Workspace core and api: organization plugin, access decision, create/rename workspace, archive members, and the `workspace` macro every domain route opts into | Workspace · Member · Session.activeOrganizationId · guard | exists in SOURCE (13 modules guarded); TARGET has no organization plugin | code: lemind-mono/apps/api/src/utils/workspace/index.ts:18-37 | build | plan · spec-writer, delivery plan |
| S6 | backend | A storage infra package and the documents upload flow (reserve → browser PUT → confirm), optional when unconfigured | StorageClient · Document · signed URL | exists in SOURCE; TARGET has no storage | code: lemind-mono/packages/infra/storage/src/index.ts:38-119 | build | plan · spec-writer, delivery plan |
| S7 | backend | The api app conventions: cors, openapi, RFC 9457 problem bodies, `no-store`, `/health`, module anatomy `index/service/model`, `ApiDeps` | composition root · module · macro · problem body | SOURCE has them; TARGET has the same skeleton without cors, openapi or workspace utils | code: lemind-mono/apps/api/src/app.ts:37-120 | build | plan · spec-writer, delivery plan |
| S8 | frontend | The admin structure: `_app` guard, `$slug` workspace segment, onboarding and no-access, app shell and settings nav, single layout, feature anatomy, preferences, page-state surfaces | route · layout · feature folder · guard | exists in SOURCE; TARGET has `users` only | code: lemind-mono/apps/admin/src/routes/_app.tsx:6-10 | build | plan · spec-writer, delivery plan |
| S9 | frontend | The public web owns login and signup (React islands) and hands the session off to the admin with a validated `?redirect=` | login · signup · auth client · redirect | exists in SOURCE with tests; TARGET web is a placeholder | code: lemind-mono/apps/web/src/features/auth/lib/redirect.ts:5-17 | build | plan · spec-writer, delivery plan |
| S10 | frontend | Design-system packages `ui`, `utils`, `elements`, `helpers`, `patterns` installed from tc96 parttens, with the downward layer rules in lint | package · components.json · lint override | exists in SOURCE; TARGET has none of them | record: lemind-mono/AGENTS.md:44 · code: lemind-mono/vite.config.ts:9-83 | build | plan · spec-writer, delivery plan |
| S11 | tooling | The harness pieces only SOURCE has: schemas and seeds per domain, local edge (`dev:edge`, dev-proxy, Caddy), `.github` workflows, root `catalog`, web `.env.example` | database · seeds · dev-proxy · CI · catalog | SOURCE has them; TARGET has two schemas, no edge, no CI, catalog of two entries | code: lemind-mono/package.json:21-48 | build | plan · spec-writer, as gates and setup of the plan |
| S12 | stack | The tenancy model: Better Auth organization, `organization_id` FK on every domain table, scoping by repository predicate (no RLS), workspace taken from the session and never the path, `$slug` in the admin URL | Workspace · tenancy · RLS | decided only in a draft plan and in code; no ADR | record: lemind-mono/docs/plans/workspace.md:36 · code: lemind-mono/packages/core/tasks/src/repository.ts:30-31 | technical-decision | plan · software-architect, ADR |
| S13 | stack | How a record of one domain points to a record of another: polymorphic `entityType/entityId` (activity), taggable type (tags), `RECORD_TYPES` enum (links) versus one FK column per target (documents) | RecordRef · polymorphic key · FK | SOURCE uses both shapes; the FK shape hard-wires legal tables | code: lemind-mono/packages/infra/database/src/schemas/documents.ts:24-27 · lemind-mono/packages/core/links/src/contract.ts:7 | technical-decision | plan · software-architect, ADR |
| S14 | stack | The storage provider and upload shape: Cloudflare R2 through `Bun.S3Client`, presigned direct PUT, `usr/<userId>/` keys, optional client answering 503 | storage provider · signed URL | recorded only as an AGENTS.md line; no ADR | record: lemind-mono/AGENTS.md:22 | technical-decision | plan · software-architect, ADR |
| S15 | stack | The auth topology: login only on the web, admin redirects to `${WEB_URL}/login`, session cookie on the parent domain (`AUTH_COOKIE_DOMAIN`), `*.localhost` local domains | Session · cookie domain · redirect | recorded only as AGENTS.md lines; no ADR | record: lemind-mono/AGENTS.md:25,27 | technical-decision | plan · software-architect, ADR |
| S16 | stack | Where SOURCE and TARGET disagree, TARGET's newer rules win: `src/contract/{entity,query,index}.ts` with the browser-bundle guard, PGlite plus `test:pg`, infra reads no env on import, expected outcomes as values | contract layout · test db · env · error shape | recorded in TARGET; SOURCE never received those commits (7adb1a8, f8e594d) | record: tc96-mono/AGENTS.md:28,36,47 | exists | nothing; every build slice ports SOURCE code onto these rules |

### Facts

- S4 — each domain package = `src/contract.ts` + `src/repository.ts` + `src/activity.ts`; tasks adds checklist-repository, access-repository, visibility — lemind-mono/packages/core/tasks/src/index.ts:1-4, agenda/src/index.ts:1-2, notes/src/index.ts:1-2
- S4 — activity: contract, repository, diff; polymorphic `entityType` + `entityId` — lemind-mono/packages/core/activity/src/index.ts:1-3, repository.ts:27,35-36
- S4 — tags: catalog, records, normalize, polymorphic `TAGGABLE_TYPES` — lemind-mono/packages/core/tags/src/contract.ts:25
- S4 — links: `RECORD_TYPES = recordType.enumValues` + `RecordRef` — lemind-mono/packages/core/links/src/contract.ts:7
- S4 — saved-views: contract, repository, configuration (`readConfiguration`) — lemind-mono/packages/core/saved-views/src/index.ts:3
- S4 — shared: instant, postgres-error (SQLSTATE 23505), rich-text, document-number, calendar, tag-filter, sensitive-data — lemind-mono/packages/core/shared/src/index.ts:1-6, postgres-error.ts:4-11
- S4 — scope is a field pair: `TaskScope = { ownerId; organizationId }`, `TagScope`/`LinkScope = { organizationId; userId }` — lemind-mono/packages/core/tasks/src/visibility.ts:6, tags/src/records.ts:22, links/src/records.ts:9
- S4 — generic packages depend on lemind domains: tasks → legal (repository.ts:3-4), documents → `@lemind/legal/readers` (repository.ts:3), tags/links → legal + tasks, saved-views → contacts + legal + tasks — lemind-mono/packages/core/*/package.json
- S4 — SOURCE repositories throw (`throw error`, `insert returned no row`) — lemind-mono/packages/core/tasks/src/repository.ts:37,82; TARGET returns expected outcomes as values (`'email-taken'`) — tc96-mono/packages/core/users/src/repository.ts:7-8
- S4 — TARGET users exports `.`, `./contract`, `./contract/query` — tc96-mono/packages/core/users/package.json:6-10
- S4 — tests: one PGlite `test/repository.test.ts` per SOURCE package; TARGET users adds `test/postgres.test.ts` on Bun SQL
- S5 — organization plugin: no self-create, `creatorRole: 'owner'`, no deletion, `membershipLimit: 25`, invitation 48h, `member.archivedAt`, remove forbidden, last-owner demotion blocked — lemind-mono/packages/core/auth/src/auth.ts:43-59
- S5 — tables `organizations` (unique slug), `members` (unique org+user, archivedAt), `invitations`, `sessions.activeOrganizationId` FK set null — lemind-mono/packages/infra/database/src/schemas/auth.ts:17-81
- S5 — `resolveWorkspaceAccess` → first_access / archived / ready / unresolved — lemind-mono/packages/core/workspaces/src/access.ts:13-25; reserved slugs — slug.ts:1-20; permissions — permissions.ts:3-9
- S5 — `createWorkspace`: transaction + advisory lock, one per account (409), and seeds the legal `createDefaultPhaseCatalog` — lemind-mono/packages/core/workspaces/src/repository.ts:37-39; apps/api/src/modules/workspaces/index.ts:40-48
- S5 — a single active membership is adopted into the session — lemind-mono/packages/core/workspaces/src/repository.ts:57-74
- S5 — access is served at `GET /workspaces/current`; `/me` returns only the user — lemind-mono/apps/api/src/modules/workspaces/index.ts:31-37, modules/me/index.ts:13-24
- S5 — `PATCH /workspaces/current` owner/admin; members archive/unarchive — lemind-mono/apps/api/src/modules/workspaces/index.ts:69-86, modules/members/index.ts:54-81
- S5 — 13 modules use `.guard({ workspace: true })` (agenda:22, tasks:79, tags:62, saved-views:48, record-links:36, members:32, plus contacts and legal) — lemind-mono/apps/api/src/modules/*/index.ts
- S5 — no invitation route, handler or accept page — lemind-mono/apps/api/src, packages/core (no match)
- S5 — tests: lemind-mono/packages/core/workspaces/test/access.test.ts; apps/api/test/workspaces.test.ts; apps/api/test/members.test.ts:62-78
- S5 — TARGET auth has no organization plugin; auth tables lack `activeOrganizationId`; `/me` auth-only — tc96-mono/packages/core/auth/src/auth.ts:35-63, packages/infra/database/src/schemas/auth.ts:10-43, apps/api/src/modules/me/index.ts:13-24
- S6 — `createStorageClient` → putObject, deleteObject, presignUploadUrl, presignDownloadUrl; `Bun.S3Client` on the R2 endpoint; presign is local — lemind-mono/packages/infra/storage/src/index.ts:38-44,63-66,83
- S6 — takes a `StorageConfig`, reads no env; keys `usr/<userId>/...`; expiry 300s default, 3600s cap — lemind-mono/packages/infra/storage/src/index.ts:1-10,26-36,54-60
- S6 — `createOptionalStorageClient` returns null without the variables; wired in the composition root — lemind-mono/packages/infra/storage/src/index.ts:113-119, apps/api/src/index.ts:26-27, apps/api/src/app.ts:105
- S6 — `documents`: kind file|link, status pending|available, exactly one target, `available` iff `confirmedAt` — lemind-mono/packages/infra/database/src/schemas/documents.ts:10-45
- S6 — targets are FK columns to tasks, agenda, matters, lawsuits — lemind-mono/packages/infra/database/src/schemas/documents.ts:24-27
- S6 — reserve ≤ 5 GiB quota, `quota-exceeded` as a value; read access follows the target; only the creator confirms; activity recorded — lemind-mono/packages/core/documents/src/contract.ts:7-48, repository.ts:1-16,94-140
- S6 — routes `POST /documents` 201 + `uploadUrl`, `/:id/confirm`, `/:id/download`; 503 when storage is null; delete is best-effort — lemind-mono/apps/api/src/modules/documents/index.ts:26-136
- S6 — tests: fake `StorageClient` in lemind-mono/apps/api/test/documents.test.ts:18-30 (503 at :74-77); fake S3 factory in lemind-mono/packages/infra/storage/test/storage.test.ts:18-90
- S6 — admin `uploadDocumentFile` reserve → PUT → confirm with `deps` injection — lemind-mono/apps/admin/src/features/documents/api/upload-document.ts:6-32
- S7 — composition root builds db, auth, documents, storage — lemind-mono/apps/api/src/index.ts:18-27
- S7 — plugin order: cors :61, observability :62, openapi :63, `no-store` :64-66, onError :67-88, problem content-type :89-92, `/health` :93-96, authPlugin :97, modules :98-115 — lemind-mono/apps/api/src/app.ts
- S7 — `ApiDeps` and `export type App` — lemind-mono/apps/api/src/app.ts:37-44,120
- S7 — module anatomy `index.ts` (controller), `service.ts` (data access), `model.ts` (schemas) — lemind-mono/apps/api/src/modules/tasks/
- S7 — problem body `{ type, title, status, detail?, errors? }` as `application/problem+json`; VALIDATION→422, PARSE→400, NOT_FOUND→404, else 500 — lemind-mono/apps/api/src/utils/problem/index.ts:4-21, app.ts:70-86
- S7 — no role macro; role comes out of the workspace macro — lemind-mono/apps/api/src/utils/workspace/index.ts:34
- S7 — env only in SOURCE: WEB_URL, ADMIN_URL, AUTH_COOKIE_DOMAIN, CLOUDFLARE_* ×4, SENSITIVE_DATA_KEY — lemind-mono/apps/api/src/env.ts:16-27; only in TARGET: logEnv, nodeEnv — tc96-mono/apps/api/src/env.ts:11-12
- S7 — TARGET api: initLogging + initTracing, createAuth without cookieDomain, no cors, no openapi, modules me + users — tc96-mono/apps/api/src/index.ts:11-18, app.ts:33-69
- S7 — tests build the app with `createCaller` over `createApiApp(...).handle` — lemind-mono/apps/api/test/session.ts:11-47
- S8 — top-level routes `__root`, `_app`, `onboarding`, `no-access`, `api/auth/$` proxy — lemind-mono/apps/admin/src/routes/api/auth/$.ts:7-8
- S8 — `_app` beforeLoad: getSessionFn → requireUser → getAccessFn → requireWorkspace — lemind-mono/apps/admin/src/routes/_app.tsx:6-10; `loginUrl` — features/auth/guards.ts:5-17; `workspaceHome` — features/workspaces/guards.ts:10-19
- S8 — `$slug` in the URL, slug mismatch → notFound — lemind-mono/apps/admin/src/routes/_app/$slug.tsx:6-10; settings children profile, workspace, members, tags, legal — routes/_app/$slug/settings.tsx:3-10
- S8 — feature anatomy `api/ components/ config/ forms/ hooks/ pages/ route/ index.ts`; server fns call Eden — lemind-mono/apps/admin/src/features/tasks/api/list-tasks.ts:8-15
- S8 — Eden client `createApiClient(cookie)` server-only — lemind-mono/apps/admin/src/features/core/api/api-client.ts:11-12; data via route loaders, no TanStack Query (no `useQuery` match)
- S8 — shell: `AppShell` swaps workspace/settings nav — lemind-mono/apps/admin/src/routes/_app/$slug.tsx:19-23, features/shell/navigation.tsx:16,50-61; `layouts/single/`
- S8 — admin value-imports contracts that import `@lemind/database/schemas` — lemind-mono/apps/admin/src/features/tasks/api/list-tasks.ts:3 → packages/core/tasks/src/contract.ts:1; its build test checks only the server entry — lemind-mono/apps/admin/test/build.test.ts
- S8 — TARGET build test scans `.output/public/**/*.js` for table markers — tc96-mono/apps/admin/test/build.test.ts:19-26
- S9 — React islands for login, signup, session nav — lemind-mono/apps/web/src/pages/login.astro:7, signup.astro:7, index.astro:14; astro.config.mjs:6
- S9 — `createAuthClient({ baseURL: PUBLIC_API_URL })` — lemind-mono/apps/web/src/features/auth/lib/auth-client.ts:7
- S9 — `adminRedirectTarget` follows `?redirect=` only on the admin origin — lemind-mono/apps/web/src/features/auth/lib/redirect.ts:5-17; tests lemind-mono/apps/web/test/redirect.test.ts:6-24
- S9 — cookie domain is set only on the api — lemind-mono/apps/api/src/index.ts:23
- S9 — TARGET web is `<h1>tc96</h1>`, no integration, no test script, no `.env.example` — tc96-mono/apps/web/src/pages/index.astro:11, astro.config.mjs:3, package.json:6-11
- S10 — packages ui (base-ui, cva, lucide, motion), utils (`cn`), elements, helpers (React-free), patterns (checklist, collection-views, editable, properties, records, rich-text-editor, shared, surfaces) — lemind-mono/packages/patterns/src/index.ts:1-14
- S10 — layer lint `upperLayers` + overrides — lemind-mono/vite.config.ts:9-83; TARGET has none — tc96-mono/vite.config.ts
- S10 — components.json registry `@coss` — lemind-mono/components.json:1-25; root tsconfig paths for the CLI only — lemind-mono/tsconfig.json:1-30
- S10 — tokens in lemind-mono/packages/ui/src/styles/globals.css:1-11; admin `@source` elements and patterns — lemind-mono/apps/admin/src/styles/globals.css:1-6
- S10 — no tests under the design-system packages
- S11 — SOURCE schemas: users, auth, tasks, notes, agenda, documents, contacts, legal, calendar, activity, links, tags, saved-views — lemind-mono/packages/infra/database/src/schemas/index.ts:2-14; seeds incl. organizations — src/seeds/index.ts:1-13
- S11 — TARGET schemas users, auth — tc96-mono/packages/infra/database/src/schemas/index.ts:2-3
- S11 — only in SOURCE: `dev:edge`/`start:edge` (lemind-mono/package.json:21,29), compose `proxy` profile edge (docker-compose.yml:55), docker-compose.edge.yml, Caddyfile, packages/tooling/dev-proxy/src/main.ts:1-8, .github/workflows/{claude-code-review,claude}.yml, apps/api/.env.test
- S11 — root catalog: SOURCE react, base-ui, tailwind, better-auth, drizzle, zod… + platejs overrides (lemind-mono/package.json:48); TARGET vite, vite-plus only (tc96-mono/package.json:39)
- S16 — SOURCE testing is PGlite only — lemind-mono/packages/infra/database/src/testing.ts:1-12; TARGET adds `createPostgresTestDb` — tc96-mono/packages/infra/database/src/testing.ts:12-21, `test:pg` — tc96-mono/package.json:24
- S16 — SOURCE logger reads env on import — lemind-mono/packages/infra/observability/src/logger.ts:1,14; TARGET `initLogging({ level, pretty })` — tc96-mono/packages/infra/observability/src/logger.ts:26
- S16 — SOURCE history lacks TARGET commits 7adb1a8 and f8e594d — git log of lemind-mono

### Route

1. PRD (TARGET has none, so this is the first PRD, not an amendment): S1, S2, S3 — product-manager. Its Out of Scope carries S3.
2. ADR: S12 tenancy model — software-architect.
3. ADR: S13 cross-domain record references — software-architect. S4 and S6 depend on it.
4. ADR: S14 storage provider — software-architect.
5. ADR: S15 auth topology (web login, cookie domain, local domains) — software-architect.
6. delivery plan — spec-writer, by axis: tooling S11, frontend S10, backend S7, backend S5, backend S4, backend S6, frontend S9, frontend S8 — ported onto S16's rules. Order `(proposed)`: harness and design system first, then api conventions, tenancy, domains and storage, then web and admin.

### Gaps

- Which copy is the template to update: `studio-risine/tests/tc96-mono` or `gabriel-melo/tc96-mono`? — decides: owner
- Do all four domains (Tasks, Agenda, Notes, Documents) and the cross-cutting set (activity, tags, links, saved views) ship by default, or as an optional "starter" a new project can drop? — decides: owner
- Keep the one-workspace-per-account rule and the 25-member limit as template defaults? — decides: product-manager
- Invitations exist as a table and plugin config but have no route or accept page: ship the flow, or leave invitations out? — decides: product-manager
- Is the workspace `$slug` part of the admin URL in the template, given the api reads the workspace only from the session? — decides: software-architect
- Admin data flow: SOURCE uses route loaders and server functions with no TanStack Query; does the template keep that? — decides: software-architect
- Storage default: Cloudflare R2 specifically, or any S3-compatible endpoint behind the same `StorageConfig`? — decides: software-architect
- Do the `.github` Claude workflows and the local edge stack (dev-proxy, Caddy) belong in every new project? — decides: owner
- Which parttens patterns ship pre-installed versus added on demand with `bunx @tc96/parttens add`? — decides: owner
- Workspace preferences, task fields and page-state surfaces have their own SOURCE plans (docs/plans/{preferences,tasks-fields,state-surfaces}.md): part of the default, or per project? — decides: product-manager

### Owner answers (2026-10-31, before plan read this file)

- Template: the clone whose `origin` is `github.com/gblsmlo/tc96-mono`; both local clones match (HEAD 7adb1a8), this one is used.
- Default domains: Tasks, Agenda, Notes, Documents and the cross-cutting activity, tags, links and saved views all ship by default.
- Workspace rules (one workspace per account, 25-member limit): follow the product-manager's recommendation.
- Anything SOURCE does not have yet (e.g. the invitation route and accept page) is left for the next delivery.
- Admin: TanStack Start with TanStack Query, keeping route loaders and server functions.
- Storage: Cloudflare R2.
- Local edge: no `dev-proxy` package for now.
- Design system: install every tc96-parttens pattern.
- Preferences, task fields and page-state surfaces stay in the default.
- Still open: `$slug` in the admin URL (software-architect); `.github` Claude workflows and the Caddy edge compose (owner).
