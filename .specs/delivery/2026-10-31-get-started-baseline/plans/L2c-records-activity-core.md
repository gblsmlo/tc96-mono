---
layer: L2c
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L1g]
status: Approved
---

**Goal.** Domain repositories create and delete records through one registry and write the append-only activity
trail of tasks, agenda entries and notes (document events included), which outlives its record; the api lists a
record's trail.

**Skills.** `tc96-backend:drizzle-mutation`, `tc96-backend:drizzle-query`, `tc96-backend:bun-test-build`

**Consumes.**
- `records`, `Scope`, `RecordRef`, `RecordAdapter` — `plans/L1c-workspace-records-model.md#provides`
- `activity_events`, activity contract — `plans/L1f-documents-activity-model.md#provides`

### Provides

- `@tc96/records`: `createRecord(tx, scope, type: RecordType): Promise<number>`;
  `deleteRecord(db, scope, ref: RecordRef): Promise<true | 'not-found'>`.
- `@tc96/activity`: `recordActivity(tx, scope, { record: RecordRef; action: string; changes?: ActivityChange[]; documentName?: string }): Promise<void>`
  (throws when the subject is missing or of another workspace);
  `diffChanges<T>(before: T, after: T, fields: readonly (keyof T)[]): ActivityChange[]`;
  `listActivity(db, scope, ref: RecordRef, { readable: (ids: number[]) => Promise<Set<number>> }): Promise<ActivityEventResponse[] | 'not-found'>`;
  `listActivityOfDeleted(db, scope, ref: RecordRef): Promise<ActivityEventResponse[]>` (repository read for a record
  whose `records` row is gone; no route serves it).

### Must hold

- A domain row and its `records` row are written in one transaction; deletes go through `records` — ADR-0002 §2
- Activity's subject has no FK; `recordActivity` inserts only when the subject exists in the caller's workspace
  (guarded insert) and throws otherwise; a record's deletion leaves its activity rows — ADR-0002 rule 3 exception
- `@tc96/activity` is the only package that imports the activity table — ADR-0002 invariants
- Activity shows who, when and which fields changed; an update with no change records nothing — AC-38
- Subjects are `task`, `agenda_entry`, `note`; a `document` ref is never a subject — AC-38, AC-61
- Activity of another workspace's record, or of one the caller cannot read, answers `'not-found'` — ADR-0001 §3, AC-13
- Cross-cutting packages import only `@tc96/records`, `@tc96/database` and `@tc96/activity` — ADR-0002 §5

### Free to decide

Event ordering ties, how the actor's name is joined, the action vocabulary beyond created, updated, archived,
unarchived, cancelled, deleted, document_attached, document_removed; how the guard is written.

### Checks

- **C36** (AC-38) `diffChanges` returns only changed fields; equal objects → `[]`; `null → value` and array changes reported with `from` and `to` · `unit`
- **C37** (AC-38) three events on one task list newest first, each with actor name and instant; an event with a document name returns it · `integration`
- **C38** (AC-13) listing the trail of workspace B's record with A's scope returns `'not-found'`; a `document` ref → `'not-found'` · `integration`
- **I08** (—) `deleteRecord` on a task with two events leaves its tag applications and links at 0 and its two activity rows unchanged · `integration`
- **I09** (—) `deleteRecord` on a task leaves neither its `records` row nor its `tasks` row · `integration`
- **I57** (—) `recordActivity` for a nonexistent record id, and for a record of workspace B under A's scope, throws and inserts no row · `integration`
- **I58** (—) no package other than `@tc96/activity` imports the activity table from `@tc96/database`; a planted import fails · `static`

### Surface, size, done

- **Surface:** `packages/core/{records,activity}/`, `vite.config.ts` (activity-table import rule)
- **Size:** about 250 lines; backend persistence family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
