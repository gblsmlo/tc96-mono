---
layer: L2h
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L2c, L2g]
status: Approved
---

**Goal.** The api reserves, confirms on the stored object, lists and opens documents attached to tasks and agenda
entries, within a per-workspace quota on stored bytes, with read access following the target and events on its trail.

**Skills.** `tc96-backend:drizzle-mutation`, `tc96-backend:drizzle-query`, `tc96-backend:bun-test-build`

**Consumes.**
- documents table and contract — `plans/L1f-documents-activity-model.md#provides`
- `createRecord`, `recordActivity` — `plans/L2c-records-activity-core.md#provides`
- `RecordAdapter` — `plans/L1c-workspace-records-model.md#provides`; `StorageClient` (type), `documentKey` — `plans/L2g-storage-client.md#provides`

### Provides

- `reserveFile(db, scope, body, { readable }): Promise<DocumentResponse | 'target-not-found' | 'quota-exceeded'>`
- `createLinkDocument(db, scope, body, { readable }): Promise<DocumentResponse | 'target-not-found'>`
- `confirmDocument(db, scope, id, storage: Pick<StorageClient, 'stat' | 'deleteObject'>, { readable }): Promise<DocumentResponse | 'not-found' | 'already-available' | 'upload-missing' | 'quota-exceeded'>`
- `getDownloadable(db, scope, id, { readable }): Promise<{ document: DocumentResponse; key: string } | 'not-found'>`
- `listDocuments(db, scope, target: RecordRef, { readable }): Promise<DocumentResponse[] | 'not-found'>`
- `{ readable }` is a per-type map, `{ task: RecordAdapter['readable']; agenda_entry: RecordAdapter['readable'] }`, dispatched on the
  document's target type, so the caller never has to know the target before the call (owner, 2026-10-31, G3 of L2h).
- `createDocumentAdapter(targets): RecordAdapter`, built at the composition root from the task and agenda adapters, whose
  `readable` and `titles` keep only documents whose target the caller can read (owner, 2026-10-31, G3 of L2h); seed: one link and one available file row per seeded task and agenda entry.

### Must hold

- Read access follows the target record through its adapter (a `restricted` task's documents too) — AC-32, AC-25, ADR-0002 §5
- Confirm stats the key: no object → `'upload-missing'`, row stays `pending`; the stored size replaces the declared
  one — ADR-0003 Decision (Q13), AC-33
- Quota per workspace on stored bytes of `available` files of every member, archived included; pending and links
  excluded; reserve refuses early on the declared size; confirm refuses on the stored size, deletes the object and
  leaves the row `pending`; two concurrent confirms never pass 5 GiB — AC-36, ADR-0003 Decision
- Only the member who reserved may confirm — AC-37
- A link is available on creation and needs no storage — AC-35
- Confirming a file and saving a link each write one event, with the document's name, on the target's trail; a
  reserve writes none — AC-61
- Targets: `task` and `agenda_entry` only — amendment Out of Scope (documents on notes)
- Scoped by `organizationId` — ADR-0001 §3, AC-13

### Free to decide

Whether listing hides or flags pending rows, the per-workspace lock, content-type checks.

### Checks

- **C58** (AC-36) members X and Y (Y archived) hold available files totalling quota − 10 bytes: X reserves 10 → accepted and confirms with 10 stored → available (exactly 5 GiB); reserve 11 → `'quota-exceeded'`; pending reservations and links do not count · `integration`
- **C59** (AC-33) a reserved, unconfirmed file reads back `pending` and is never in the available set · `integration`
- **C60** (AC-37) another member confirming → `'not-found'`; the uploader's repeat confirm → `'already-available'` · `integration`
- **C61** (AC-32, AC-25) a member who reads the target gets the document; one who cannot read a `restricted` task gets `'not-found'` · `integration`
- **C62** (AC-35) a link document is `available` on creation · `integration`
- **C63** (AC-13) B's document with A's scope: confirm, download, list → `'not-found'`; a target of B → `'target-not-found'` · `integration`
- **C64** (AC-61) a confirmed file and a saved link each add one event with actor, instant and document name to the task's trail; a reserve never confirmed adds none · `integration`
- **C65** (AC-50) the documents seed passes the contract · `integration`
- **C178** (AC-36) declared 10 with total at quota − 10, stored 11 → `'quota-exceeded'`, `deleteObject` called with the key, row `pending` · `integration`
- **C179** (AC-33) confirm when `stat` answers `null` → `'upload-missing'`, row `pending`, no event · `integration`
- **C180** (AC-36) two concurrent confirms of 10 bytes each at quota − 10 → one `available`, one `'quota-exceeded'` · `integration`
- **I14** (—) deleting the target's `records` row leaves 0 of its documents rows · `integration`
- **I49** (—) declared 10, stored 12 within quota → the row's `sizeBytes` is 12 · `integration`

### Surface, size, done

- **Surface:** `packages/core/documents/` (outside `src/contract/`), `packages/infra/database/src/seeds`
- **Size:** about 300 lines; backend persistence family; G3 (file access)
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
