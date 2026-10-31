---
layer: L2f
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L2c]
status: Approved
---

**Goal.** The api reads agenda entries and notes for every active member of the workspace and lets only the organizer
or the author change them, with cancel instead of delete for entries.

**Skills.** `tc96-backend:drizzle-mutation`, `tc96-backend:drizzle-query`, `tc96-backend:bun-test-build`

**Consumes.**
- agenda and notes tables and contracts — `plans/L1e-agenda-notes-model.md#provides`
- `createRecord`, `recordActivity`, `diffChanges` — `plans/L2c-records-activity-core.md#provides`

### Provides

- `createAgendaEntry(db, scope, body): Promise<AgendaResponse>`
- `getAgendaEntry(db, scope, id): Promise<AgendaResponse | 'not-found'>` (cancelled included)
- `listAgenda(db, scope, query): Promise<{ items: AgendaResponse[] }>`
- `updateAgendaEntry(db, scope, id, patch): Promise<AgendaResponse | 'not-found' | 'forbidden' | 'invalid-interval'>`
- `cancelAgendaEntry(db, scope, id): Promise<AgendaResponse | 'not-found' | 'forbidden'>`
- `createNote`, `getNote`, `listNotes`; `updateNote(db, scope, id, patch): Promise<NoteResponse | 'not-found' | 'forbidden'>`
- `agendaAdapter`, `noteAdapter: RecordAdapter`; seeds for both, by two different members.

### Must hold

- Every active member lists and opens every entry and note of the workspace — AC-60
- Only the organizer changes or cancels an entry, only the author changes a note; anyone else gets `'forbidden'` — AC-60
- A cancelled entry still opens and carries `cancelledAt`; a repeat cancel keeps the first instant — AC-30
- A note's rich text reads back unchanged — AC-31
- Every read and write scoped by `organizationId` — ADR-0001 §3, AC-13, AC-14
- Create, change and cancel record activity — AC-38
- Note deletion is built in L3h — AC-62

### Free to decide

Whether the agenda list shows cancelled entries, window semantics of `from`/`to`, notes ordering.

### Checks

- **C50** (AC-30) cancel sets `cancelledAt`; a second cancel keeps it and adds no event; get after cancel returns the entry · `integration`
- **C51** (AC-30) moving the end before the stored start → `'invalid-interval'`, entry unchanged · `integration`
- **C52** (AC-31) a note with heading, marks and list reads back deep-equal after update · `integration`
- **C53** (AC-13, AC-14) with A's scope: B's entry and note → `'not-found'`; A's lists hold no B row · `integration`
- **C54** (AC-60) another active member lists and opens the organizer's entry and the author's note; their update, cancel or note update → `'forbidden'`, record unchanged; an archived member's entries still list for others · `integration`
- **C55** (AC-38) create, a title change and a cancel each record one event, the change listing `title` only · `integration`
- **C56** (AC-50) the agenda and notes seeds pass their contracts · `integration`

### Surface, size, done

- **Surface:** `packages/core/{agenda,notes}/` (outside `src/contract/`), `packages/infra/database/src/seeds`
- **Size:** about 290 lines; backend persistence family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
