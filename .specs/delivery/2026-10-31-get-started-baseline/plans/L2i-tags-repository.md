---
layer: L2i
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L2c]
status: Approved
---

**Goal.** The api keeps a workspace tag catalog without duplicates and sets the tags of a record.

**Skills.** `tc96-backend:drizzle-mutation`, `tc96-backend:drizzle-query`, `tc96-backend:bun-test-build`

**Consumes.**
- tags tables and contract — `plans/L1g-tags-links-views-model.md#provides`
- `Scope`, `RecordRef`, `isSqlState` — `plans/L1c-workspace-records-model.md#provides`

### Provides

- `listTags(db, scope): Promise<TagResponse[]>`
- `createTag(db, scope, body): Promise<TagResponse | 'duplicate'>`
- `updateTag(db, scope, id, body): Promise<TagResponse | 'not-found' | 'duplicate'>`
- `removeTag(db, scope, id): Promise<true | 'not-found'>`
- `setRecordTags(db, scope, ref, tagIds, { readable }): Promise<TagResponse[] | 'not-found' | 'unknown-tag' | 'too-many-tags'>`
- `tagsOf(db, scope, refs: RecordRef[]): Promise<Map<number, TagResponse[]>>`; seed: a small catalog applied to seeded records.

### Must hold

- One catalog per workspace, visible to every member — AC-39
- No duplicate by normalized name, under concurrency — AC-40
- A tag application points at a record of the same workspace — ADR-0002 §4
- Taggable types: `task`, `agenda_entry`; notes and documents are not tagged — AC-41
- Scoped by `organizationId` — ADR-0001 §3, AC-13

### Free to decide

Remove as archive or delete (C67 observes only the catalog), ordering of the catalog.

### Checks

- **C66** (AC-40) with `Urgent` present, `" urgent "` → `'duplicate'` and one row; two concurrent creates of `Novo` → one row; renaming `Baixa` to `"URGENT"` → `'duplicate'` · `integration`
- **C67** (AC-39) a rename shows in `listTags` for another member; a removed tag is absent from it · `integration`
- **C68** (AC-41) setting two tags on a task is read back by `tagsOf`; 21 tags → `'too-many-tags'`; B's tag id → `'unknown-tag'` · `integration`
- **C69** (AC-13) update or remove of B's tag with A's scope → `'not-found'` · `integration`
- **C70** (AC-50) the tags seed passes the contract · `integration`
- **I15** (—) inserting a tag application for a nonexistent record, or for a record of B under A's workspace key, is refused with SQLSTATE 23503 · `integration`
- **I16** (—) deleting a record's `records` row leaves 0 of its tag applications · `integration`

### Surface, size, done

- **Surface:** `packages/core/tags/` (outside `src/contract/`), `packages/infra/database/src/seeds`
- **Size:** about 250 lines; backend persistence family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
