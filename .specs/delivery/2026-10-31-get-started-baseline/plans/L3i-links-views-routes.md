---
layer: L3i
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L3f, L2j]
status: Approved
---

**Goal.** The admin links and unlinks tasks and agenda entries, and saves, renames and deletes a member's own views
of a collection, over HTTP.

**Skills.** `tc96-backend:elysia-build`, `tc96-backend:elysia-schema`, `tc96-core:http-contract`,
`tc96-backend:bun-test-build`

**Consumes.**
- `ApiDeps.adapters`, `linkable`, `viewCollections` — `plans/L3f-cross-cutting-routes.md#provides`
- `workspace` macro — `plans/L3b-workspace-routes.md#provides`
- links and saved views — `plans/L2j-links-views-repository.md#provides`

### Provides

Under `{ workspace: true }`:
- `GET /records/:type/:id/links` → 200 `RecordLinkResponse[]` | 404
- `POST /links` body `createRecordLinkBody` → 201 | 404 | 409 `duplicate` | 422 (`self-link`, type outside `linkable`)
- `DELETE /links/:id` → 204 | 404
- `GET /saved-views?collection=` → 200; `POST /saved-views` → 201 | 409 `duplicate` | 422
- `PATCH /saved-views/:id` body `renameSavedViewBody` → 200 | 404 | 409; `DELETE /saved-views/:id` → 204 | 404

### Must hold

- A saved view's `tagIds` are re-checked against the caller's workspace before use, and `sort.field` maps to a fixed set
  of columns, never used raw; link titles are asked only for ids already filtered through `readable`, per type — G3 of
  L2j (owner, 2026-11-01)
- Links shown only to who reads both ends; made and removed only by such a member — AC-42, AC-64
- Linkable types `task`, `agenda_entry` — AC-42
- A saved view is listed, renamed and deleted only by its owner; another member gets 404 — AC-43, AC-65
- Another workspace's record answers 404 — AC-13

### Free to decide

Route grouping, OpenAPI summaries.

### Checks

- **C111** (AC-42) POST /links task ↔ agenda entry → 201; each end's links list shows the other with title; the same pair again → 409 or 201 with one row; an end of B → 404 · `integration`
- **C112** (AC-43) POST a saved view for `task` → 201; `GET /saved-views?collection=task` lists it for its owner with the same configuration; `agenda_entry` does not; another member's GET does not · `integration`
- **C200** (AC-64) DELETE /links/:id by a member who reads both ends → 204, neither end lists it; by a member who cannot read one end → 404, link remains · `integration`
- **C201** (AC-65) the owner PATCHes the name → 200 and GET shows it; DELETE → 204 and GET no longer lists it; another member's PATCH or DELETE → 404 · `integration`
- **C202** (AC-42) POST /links with a `note` end → 422 · `integration`

### Surface, size, done

- **Surface:** `apps/api/src/modules/{record-links,saved-views}`, `apps/api/test`; widened by the owner
  on 2026-11-02 after review: `packages/core/saved-views/src/contract/query.ts` and its test (a per-collection enum for
  `sort.field`), and `packages/core/links/` (its `Titles` callback takes `RecordRef[]`, so titles are
  asked per type)
- **Size:** about 220 lines; backend http family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
