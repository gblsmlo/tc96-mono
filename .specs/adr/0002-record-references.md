# 0002. Cross-domain references go through a `records` supertype table, not per-target FK columns

- **Status:** Accepted (owner, 2026-10-31)
- **Date:** 2026-10-31
- **Origin:** triage `.specs/triage/2026-10-31-lemind-baseline.md`, slice S13 (with S4 and S6); PRD CAP-9 to CAP-13
- **Supersedes:** none

## Context

The template ships Tasks, Agenda, Notes and Documents, plus five cross-cutting capabilities that point at records of
other domains: documents attach to tasks and agenda entries (CAP-9), the activity trail covers every record (CAP-10),
tags apply to records (CAP-11), links join two records of the workspace (CAP-12), and saved views belong to a
collection (CAP-13). A fork must be able to add its own domain, as lemind added legal and contacts, without editing
those five packages.

The fork lemind-mono uses two shapes at once. Polymorphic `type + id` with three separate registries: the
`activity_entity_type` enum for activity (`packages/infra/database/src/schemas/activity.ts:15`), `TAGGABLE_TYPES` for
tags (`packages/core/tags/src/contract.ts:25`), and the `record_type` enum read as `RECORD_TYPES` with `RecordRef` for
links (`packages/core/links/src/contract.ts:7`). None of these has referential integrity. Documents instead carry one
FK column per target (`taskId`, `agendaEntryId`, `matterId`, `lawsuitId`) with a `num_nonnulls(...) = 1` check
(`packages/infra/database/src/schemas/documents.ts:24-27`). Because of the FK shape and the per-type readers, tasks,
documents, tags, links and saved-views import `@lemind/legal`, `@lemind/contacts` or `@lemind/tasks`
(triage S4 Facts). The template's guardrails hold: `apps → core → infra`, a core package's contract lives in
`src/contract/`, and `@tc96/database` is the persistence model.

## Decision

We will give every record that other domains may point at a row in one `records` supertype table, and make every
cross-domain reference a foreign key to `records.id`. Concretely:

1. **One registry.** `@tc96/database/src/schemas/records.ts` declares the `record_type` pgEnum (template values
   `task`, `agenda_entry`, `note`, `document`) and the `records` table (`id` identity, `type record_type`, the
   workspace key that the tenancy ADR from slice S12 decides). It is the only list of record types. Every core
   package reads it as `recordType.enumValues` and never writes a type name as a literal. A fork adds a domain by
   adding an enum value here and running `db:generate`. That edits the persistence model, which forks change anyway,
   and leaves the cross-cutting packages untouched.
2. **Class-table shape for domain records.** A domain table's primary key is also its FK to `records.id`
   `ON DELETE CASCADE` (for example `tasks.id → records.id`). The domain repository inserts the `records` row and its
   own row in one transaction, and deletes a record by deleting its `records` row.
3. **The rule for which shape when:**
   - A reference from a cross-cutting package to a record (document target, applied tag, link end) is an FK to
     `records.id` `ON DELETE CASCADE`. Deleting a record removes its documents rows, tag applications and links in the
     database, with no application code.
   - **The one exception is the activity subject** (Q18, AC-62). Activity is an append-only trail that must outlive
     its record, so `activity` carries `record_type` (the registry's enum) plus `record_id` with no FK to `records`.
     Its workspace key stays a plain FK. The integrity the FK gave at write time moves into the only writer:
     `recordActivity` inserts with `INSERT ... SELECT ... FROM records WHERE id = $record_id AND <workspace key> =
     $workspace`, so an event for a missing record, or for a record of another workspace, inserts zero rows and
     `recordActivity` throws. A domain that deletes a record writes its `deleted` event first and then deletes the
     `records` row, in one transaction. Deleting a record leaves its activity rows in place, for every record type.
   - A reference to a kind of record, not to one row (a saved view's collection), is a `record_type` column with no
     FK.
   - A reference the referencing package may already import (inside one domain, or to `users`/the workspace in
     infra) stays a plain FK to that table, as today.
   - No table carries one FK column per target, and no table other than `activity` carries `type + id` without an FK.
4. **Same-workspace by construction.** Links and tag applications reference `(workspace key, record_id)` as a
   composite FK to a unique `records(workspace key, id)`, so the database refuses an association across workspaces
   (AC-42). This depends on the tenancy column decided in S12.
5. **Dependency direction.** The cross-cutting packages depend only downward:
   - A new core package `@tc96/records` owns the `RecordRef` contract (`src/contract/`), `createRecord`/`deleteRecord`,
     and the `RecordAdapter` port: resolve a batch of ids of one type to `{ id, title }`, and say whether a user may
     read them.
   - `activity`, `tags`, `links`, `saved-views` and `documents` import `@tc96/records` and `@tc96/database`. Among
     themselves they may import only `@tc96/activity`. They import no domain package.
   - Domain packages (`tasks`, `agenda`, `notes`, a fork's `legal`) import `@tc96/records` and may import the
     cross-cutting packages (to record activity, for example). No cross-cutting package imports them back.
   - The api's composition root builds `{ [K in RecordType]: RecordAdapter }` from the domain packages and passes it
     to the cross-cutting services. That is where documents' "read access follows the target" and links' "open the
     other record" resolve.

6. **Deletion policy** (Q17, amendment 2026-10-31 AC-62 to AC-65). The baseline delivery
   (`2026-10-31-get-started-baseline`) deletes exactly four things: a document (AC-63), a note (AC-62), a link
   (AC-64) and a saved view (AC-65). It opens no door that deletes a task or an agenda entry: a task is archived
   (AC-27) and an agenda entry is cancelled (AC-30).
   - A note is deleted through `deleteRecord` (rule 2). Notes carry no documents, so its cascade orphans no stored
     object; its trail survives under the rule 3 exception.
   - A document is the only deleted record that owns a stored object, and it pays for that object inline, in the
     order ADR-0003 fixes: the object is deleted first, and the `records` row's removal commits only after that
     succeeds. No database transaction is held across the call to storage.
   - A link and a saved view are rows, not records; deleting them cascades nothing.
   - Since tasks and agenda entries are never deleted, no cascade in this delivery reaches a document row other than
     through the document's own removal, so no stored object is orphaned by a cascade. The sweep of stored files for a
     cascading delete (a domain delete calling documents first, or a sweep over orphaned keys) is still decided and
     built by the first delivery that adds a delete of a record that can carry documents.

**Axis that decided it:** boundary. The generic packages must not know which domains exist, and the database must
still hold integrity and cascade.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| One FK column per target table, with an exactly-one-target check (lemind's documents) | Every new domain adds a column, an index and a term in the `num_nonnulls` check to each cross-cutting table, and the core package must know the new target. This is how lemind's generic packages came to import `@lemind/legal`. |
| Polymorphic `type + id` with no FK (lemind's activity, tags, links) | No referential integrity: a link or tag can point at an id that does not exist. Cascade on delete becomes application code each domain must remember to call for every cross-cutting package, and that has to be proved per domain × capability. |
| One registry per capability (`activity_entity_type`, `TAGGABLE_TYPES`, `record_type`) | Three lists drift apart, and a fork edits three places to add one domain. |
| One join table per target and capability (`task_tags`, `agenda_tags`, ...) | Domains × capabilities tables. The generic package must know every table, which is the same hard-wiring as per-target FKs. |
| Q18: keep the activity FK and tombstone the note instead (keep its `records` row, mark the note deleted) | Keeps rule 3 whole and the FK, but the deleted note's `records` row keeps its tag applications and links alive, so every reader of note ids (notes list and detail, the notes `RecordAdapter`, links, tags, saved views) must filter the tombstone: one proof per domain × capability, the cost this ADR exists to remove. It keeps the content the author deleted in the database. A fork inherits it as a pattern to copy into each domain whose trail must survive, instead of a property of the trail. |

## Consequences

- **Gains:**
  - Integrity and cascade are enforced by Postgres for every record type, present and forked.
  - A fork adds a domain by touching only `@tc96/database` (enum value, its table with `id → records.id`), its own
    core package and the api's adapter registry.
  - One proof per cross-cutting table replaces one proof per domain × capability.
- **Costs:**
  - Every domain insert writes two rows in one transaction, and a domain's ids come from `records`, so they are no
    longer a per-table identity. Ids are unique across types, and type plus id stays in `RecordRef` for routing.
  - Deleting a domain row directly (not through `records`) would orphan its `records` row. The repository must always
    delete through `records`.
  - Postgres enum values can be added but not removed. Removing a record type is an expand/contract migration with a
    new enum type (proposed).
  - Documents' cascade deletes rows only, so a deleted record would leave its stored objects in the bucket. The
    deletion policy below keeps that from happening in this delivery; the sweep is a cost the first delivery that
    adds a delete must pay.
  - Activity loses its database FK on the subject: referential integrity there is held by `recordActivity`'s guarded
    insert, so a write that bypasses `recordActivity` (a raw insert into `activity`) is not refused by Postgres. Rows
    of deleted records stay forever, for every type, a fork's included (proposed: growth is bounded only by the
    workspace's lifetime). Reading a trail must authorize through the record's `RecordAdapter`; a deleted record
    resolves to not-found, so its trail is unreachable by any route, which is what AC-62 asks of this delivery.
  - Removing a document costs one storage round trip before the row commits, and a failure between the object delete
    and the commit leaves a listed document whose object is gone until the member retries (ADR-0003).
  - Adds one core package (`@tc96/records`) and one port, wired in the api's composition root.
  - The ported lemind schemas change shape (documents loses four FK columns, activity/tags/links lose their own type
    enums). TARGET has no data in these tables, so there is no backfill.
- **Verifiable invariants:**
  - The cross-cutting packages (`activity`, `tags`, `links`, `saved-views`, `documents`) import no domain package
    (`@tc96/tasks`, `@tc96/agenda`, `@tc96/notes`), and `packages/infra` imports no core package. Static:
    `no-restricted-imports` overrides in the `lint` block of `vite.config.ts`, run by `bun run lint`.
  - The only `record_type` pgEnum is in `@tc96/database/src/schemas/records.ts`, and no cross-cutting package's `src/`
    contains a record type name as a string literal. Static: a `bun test` that greps the five packages' `src/` for
    each `recordType.enumValues` entry and lists `pgEnum(` calls in `src/schemas`.
  - The api's adapter registry is typed `{ [K in RecordType]: RecordAdapter }`, so adding an enum value without an
    adapter fails `bun run typecheck`. Static.
  - Deleting a record's `records` row removes its domain row and its documents, tag applications and links, and leaves
    its activity rows. Integration: one PGlite test per cross-cutting table in `bun run test`. Delete a record through
    `deleteRecord`, then count the dependent rows (0) and its activity rows (unchanged).
  - `recordActivity` refuses a subject that does not exist and a subject of another workspace: it inserts nothing and
    throws. Integration: PGlite test in `@tc96/activity`.
  - `activity` is written only by `@tc96/activity`: static, no package other than `@tc96/activity` imports the
    `activity` table from `@tc96/database` (a `bun test` grep, or `noRestrictedImports`).
  - Inserting a link, tag application or document whose `record_id` does not exist is refused with SQLSTATE 23503.
    Inserting a link whose two ends belong to different workspaces is also refused. Integration: PGlite test in
    `@tc96/links`/`@tc96/tags`.
  - A domain repository's delete leaves no `records` row without its domain row. Integration: PGlite test per domain
    package (`tasks`, `agenda`, `notes`, `documents`).
  - `DELETE` exists only for documents, notes, links and saved views, never for tasks or agenda entries (rule 6).
    Unit: a `bun test` over the api's route table (`createApiApp(...).routes`) lists every `DELETE` path and compares
    it to an allowlist (`/documents/:id`, `/notes/:id`, the links and saved-views removal paths, and
    `/tasks/:id/checklist/:itemId`, which removes a checklist item, not a record: owner, 2026-10-31, Q27). Any other
    `DELETE` under tasks or agenda fails it until the delivery that adds it also adds the sweep and edits the allowlist.
  - No table in `src/schemas` declares two or more nullable FK columns to different record tables, nor a
    `*_type`/`*_id` pair without an FK, except `activity` (`record_type`/`record_id`), named in the test. Static: a `bun test` over the Drizzle table metadata in `@tc96/database`.

## Open questions

- [GAP: the name and type of the workspace key on `records`, and therefore the composite FK of rule 4. — decides:
  software-architect, in the S12 tenancy ADR being written in parallel]
- [GAP: which record types are taggable and linkable once legal and contacts are cut (PRD US-8 gap). Under this ADR,
  the subset is declared in the api's adapter registry, not in the cross-cutting packages. — decides: product-manager,
  from spec-writer's list]
