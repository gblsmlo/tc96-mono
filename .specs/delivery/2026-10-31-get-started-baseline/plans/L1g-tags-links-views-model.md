---
layer: L1g
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L1f]
status: Approved
---

**Goal.** The tags, links and saved-views repositories, routes and admin forms code against their tables and contracts.

**Skills.** `tc96-backend:drizzle-zod`, `tc96-backend:bun-test-build`

**Consumes.**
- `records`, `recordType`, `RecordRef`, parity checks — `plans/L1c-workspace-records-model.md#provides`

### Provides

- Tables: `tags { id, organizationId, name, normalizedName, color tag_color, archivedAt | null; unique(organizationId,
  normalizedName) }`; `record_tags { organizationId, recordId, tagId → tags cascade; (organizationId, recordId) →
  records(organizationId, id) cascade; primary key (recordId, tagId) }`; `record_links { id, organizationId,
  fromRecordId, toRecordId; both (organizationId, *) → records(organizationId, id) cascade; check from ≠ to; one row per
  unordered pair }`; `saved_views { id, organizationId, ownerUserId → users, collection recordType, name,
  configuration jsonb; unique(organizationId, ownerUserId, collection, name) }`.
- `@tc96/tags/contract/query` (table-free): `normalizeTagName(name): string`; `tagFieldRules`;
  `createTagInput { name, color }`, `updateTagInput { name?, color? }`, `recordTagsInput { tagIds: number[] }`;
  `MAX_TAGS_PER_RECORD = 20`; `tagParams { id }`. `@tc96/tags/contract`: door schemas from the same rules,
  `tagResponse { id, name, color }`.
- `@tc96/links/contract/query`: `createRecordLinkInput { from: RecordRef, to: RecordRef }`, `recordLinkParams { id }`.
  `@tc96/links/contract`: `recordLinkResponse { id, other: RecordRef & { title: string } }`.
- `@tc96/saved-views/contract/query`: `savedViewConfiguration { filters: Record<string, unknown>, sort: { field, direction } | null, layout: string }`,
  `readConfiguration(raw: unknown): SavedViewConfiguration`; `createSavedViewInput { name, collection, configuration }`;
  `renameSavedViewInput { name }`; `listSavedViewsQuery { collection }`, `savedViewParams { id }`.
  `@tc96/saved-views/contract`: door schemas from the same rules, `savedViewResponse { id, name, collection, configuration }`.

### Must hold

- Tag uniqueness is on the normalized name per workspace; the catalog is flat — AC-40, amendment Out of Scope
- Tag applications and links reference records of the same workspace by composite FK — ADR-0002 §4, AC-42
- A record is never linked to itself; one link per pair — AC-42
- A saved view's collection is a `record_type` column with no FK; it belongs to the member who saved it — ADR-0002 §3, AC-43, AC-65
- Write rules once in `query.ts`; `readConfiguration` is pure — ADR-0006 Decision

### Free to decide

Tag colors and name length, configuration keys per collection, whether a tag's removal archives or deletes it.

### Checks

- **C18** (AC-40) `normalizeTagName` gives one value for `"Urgent"`, `" urgent "`, `"URGENT"`, and collapses
  `"alta   prioridade"` to `"alta prioridade"` · `unit`
- **C19** (AC-43) `readConfiguration` keeps known keys, drops an unknown filter key, and returns the default for a
  non-object · `unit`
- **C20** (AC-42) the database refuses a link whose two ends are the same record, and a second row for the same pair
  in either order · `integration`

### Surface, size, done

- **Surface:** `packages/infra/database/{src/schemas,drizzle}`, `packages/core/{tags,links,saved-views}/src/contract/`, their `test/`
- **Size:** about 290 lines; backend persistence family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
