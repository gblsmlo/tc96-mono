---
layer: L3f
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L3c, L3d, L3e, L2i]
status: Approved
---

**Goal.** The admin reads the trail of a task, agenda entry or note, keeps the tag catalog and tags records, through
one adapter registry the composition root builds.

**Skills.** `tc96-backend:elysia-build`, `tc96-backend:elysia-schema`, `tc96-core:http-contract`,
`tc96-backend:bun-test-build`

**Consumes.**
- `ApiDeps` — `plans/L3a-api-conventions.md#provides`; `workspace` macro — `plans/L3b-workspace-routes.md#provides`
- adapters — `plans/L2d-tasks-repository.md#provides`, `plans/L2f-agenda-notes-repository.md#provides`, `plans/L2h-documents-repository.md#provides`
- `listActivity` — `plans/L2c-records-activity-core.md#provides`; tags — `plans/L2i-tags-repository.md#provides`

### Provides

- `ApiDeps.adapters: { [K in RecordType]: RecordAdapter }`, with the declared subsets `activitySubjects` (`task`,
  `agenda_entry`, `note`), `taggable` and `linkable` (`task`, `agenda_entry`), `viewCollections` (`task`,
  `agenda_entry`, `note`).
- Under `{ workspace: true }`:
  - `GET /records/:type/:id/activity` → 200 `ActivityEventResponse[]` | 404 | 422 (type outside `activitySubjects`)
  - `GET /tags` → 200; `POST /tags` → 201 | 403 | 409 `duplicate` | 422; `PATCH /tags/:id` → 200 | 403 | 404 | 409; `DELETE /tags/:id` → 204 | 403 | 404
  - `PUT /records/:type/:id/tags` body `recordTagsBody` → 200 `TagResponse[]` | 404 | 422
- Task and agenda responses of L3c and L3d gain `tags: TagResponse[]`.

### Must hold

- `tagsOf` (L2i) and any title lookup take only refs already filtered through the target adapter's `readable`, so a tag or a
  title of a record the caller cannot read never leaves the api — L2i review (owner, 2026-10-31)
- `onError` in `apps/api/src/app.ts` maps validation, parse and not-found errors by `instanceof` (Elysia's error classes), not
  by `code`, so a foreign error carrying `code: 'VALIDATION'` gets the generic 500 problem; and the OpenAPI UI is off
  unless the env enables it (only `/openapi/json` by default), since its CDN script has no SRI — G3 of L3a, ASVS 7.4.1,
  14.2.3 (owner, 2026-10-31)
- Adding a record type without an adapter fails `bun run typecheck` — ADR-0002 §5
- `DELETE` exists only on the allowlist: `/documents/:id` (L3g), `/notes/:id` (L3h), `/links/:id` and
  `/saved-views/:id` (L3i), `/tags/:id` (this layer, a catalog entry, not a record), plus
  `/tasks/:id/checklist/:itemId` (L3c) until gap Q27 is answered; never a task or an agenda entry — ADR-0002 rule 6,
  AC-27, AC-30
- The tag catalog is changed by `owner` and `admin` only — AC-39
- Tags only on tasks and agenda entries; a document has no trail of its own — AC-41, AC-61
- Another workspace's record answers 404 — AC-13

### Free to decide

Route grouping, whether tags travel inline on lists or in a second call.

### Checks

- **I27** (—) removing one key from the adapter registry fails `bun run typecheck` · `static`
- **I50** (—) every `DELETE` path in the api's route table is on the allowlist above (paths of later layers listed ahead); a planted `DELETE /tasks/:id` or `DELETE /agenda/:id` fails · `unit`
- **C107** (AC-38) after a title change, `GET /records/task/:id/activity` lists the event with actor name, instant and `title` from/to; the same for a note; B's record → 404 · `integration`
- **C108** (AC-39) a `member` POST /tags → 403; `admin` → 201; owner rename → 200 and `GET /tags` for a member shows it · `integration`
- **C109** (AC-40) with `Urgent`, POST `" urgent "` → 409; `GET /tags` still one · `integration`
- **C110** (AC-41) PUT two tags on a task and one on an agenda entry, then `GET /tasks?tag=<one>` and `GET /agenda?tag=<one>` hold only records carrying it · `integration`
- **C113** (AC-41) PUT tags on a `note` or `document` → 422 · `integration`
- **C190** (AC-61) after a link document is created on a task, `GET /records/task/:id/activity` shows its event with the document name; `GET /records/document/:id/activity` → 422 · `integration`

### Surface, size, done

- **Surface:** `apps/api/src/{index.ts,app.ts,modules/{activity,tags}}`, `apps/api/test`; widened by the owner
  on 2026-11-01 after review: `apps/api/src/adapters.ts` (the registry and `recordSubsets`, which L3g and L3i import),
  `apps/api/src/env.ts` and `apps/api/.env.example` (`OPENAPI_UI`), and the `tags` field in
  `apps/api/src/modules/{tasks,agenda}/index.ts`
- **Size:** about 260 lines; backend http family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
