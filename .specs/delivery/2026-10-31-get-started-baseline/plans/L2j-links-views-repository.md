---
layer: L2j
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L2c]
status: Approved
---

**Goal.** The api links two tasks or agenda entries of a workspace, lists and removes a record's links for who reads
both ends, and keeps each member's own named views of a collection.

**Skills.** `tc96-backend:drizzle-mutation`, `tc96-backend:drizzle-query`, `tc96-backend:bun-test-build`

**Consumes.**
- links and saved-views tables and contracts — `plans/L1g-tags-links-views-model.md#provides`
- `Scope`, `RecordRef`, `RecordAdapter`, `isSqlState` — `plans/L1c-workspace-records-model.md#provides`

### Provides

- `createRecordLink(db, scope, body, { readable }): Promise<RecordLinkResponse | 'not-found' | 'self-link' | 'duplicate'>`
- `listRecordLinks(db, scope, ref, { readable, titles }): Promise<RecordLinkResponse[] | 'not-found'>`
- `removeRecordLink(db, scope, id, { readable }): Promise<true | 'not-found'>`
- `listSavedViews(db, scope, collection): Promise<SavedViewResponse[]>`
- `createSavedView(db, scope, body): Promise<SavedViewResponse | 'duplicate'>`
- `renameSavedView(db, scope, id, { name }): Promise<SavedViewResponse | 'not-found' | 'duplicate'>`
- `deleteSavedView(db, scope, id): Promise<true | 'not-found'>`
- seed: one link between a seeded task and agenda entry, one saved view per collection.

### Must hold

- A link is made by a member who reads both ends, shows from both ends, and is hidden from who cannot read one end — AC-42
- Removing a link needs read access to both ends; it leaves neither record showing it — AC-64
- Both ends in the caller's workspace, by composite FK; linkable types `task`, `agenda_entry` — ADR-0002 §4, AC-42
- A saved view is the saving member's own, per collection; only that member sees, renames or deletes it — AC-43, AC-65
- Scoped by `organizationId` — ADR-0001 §3, AC-13

### Free to decide

Link ordering, saved-view ordering, how a reversed duplicate answers (C71 observes one row).

### Checks

- **C71** (AC-42) linking a task to an agenda entry: each end's list shows the other with its title; the same or reversed pair again leaves one row; a self-link → `'self-link'` · `integration`
- **C72** (AC-43) a saved view of `task` lists for its owner under `task` only, not under `agenda_entry` nor for another member; the same name again → `'duplicate'`; its configuration reads back equal · `integration`
- **C73** (AC-13) linking to B's record, or listing B's record's links, with A's scope → `'not-found'` · `integration`
- **C74** (AC-50) the links and saved-views seeds pass their contracts · `integration`
- **C181** (AC-42, AC-25) a link from a `workspace` task to a `restricted` task is absent from the lists of a member who cannot read the restricted end; linking to that end → `'not-found'` · `integration`
- **C182** (AC-64) a member who reads both ends removes the link; neither end lists it; a member who cannot read one end → `'not-found'` and the link remains · `integration`
- **C183** (AC-65) the owner renames a view (shown with the new name; a name already used in that collection → `'duplicate'`) and deletes it (no longer listed); another member renaming or deleting → `'not-found'`, view unchanged · `integration`
- **I17** (—) a link row with a nonexistent end, or with an end of B under A's key, is refused with SQLSTATE 23503 · `integration`
- **I18** (—) deleting a record's `records` row leaves 0 of its links · `integration`

### Surface, size, done

- **Surface:** `packages/core/{links,saved-views}/` (outside `src/contract/`), `packages/infra/database/src/seeds`; widened by the owner on
  2026-11-01 after review: `packages/core/saved-views/src/contract/query.ts` (one schema per filter key, G3 of L2j)
- **Size:** about 300 lines; backend persistence family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
