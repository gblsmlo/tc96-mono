---
layer: L3h
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L3d, L3f]
status: Approved
---

**Goal.** A note's author deletes it; it leaves the list and its address, while its activity trail is kept and ends
with who deleted it and when.

**Skills.** `tc96-backend:drizzle-mutation`, `tc96-backend:drizzle-query`, `tc96-backend:elysia-build`,
`tc96-backend:bun-test-build`

**Consumes.**
- notes repository — `plans/L2f-agenda-notes-repository.md#provides`
- `deleteRecord`, `recordActivity`, `listActivityOfDeleted` — `plans/L2c-records-activity-core.md#provides`
- notes routes — `plans/L3d-agenda-notes-routes.md#provides`; `DELETE` allowlist I50 — `plans/L3f-cross-cutting-routes.md#provides`

### Provides

- `deleteNote(db, scope, id): Promise<true | 'not-found' | 'forbidden'>`
- `DELETE /notes/:id` under `{ workspace: true }` → 204 | 403 `forbidden` | 404

### Must hold

- Only the author deletes; another member gets 403 and the note remains — AC-60, AC-62
- In one transaction, the `deleted` event is written first (its subject still exists for the guarded insert), then
  the note goes through `deleteRecord` — ADR-0002 rule 3 exception, rules 2 and 6
- After deletion the note is absent from the list and its address answers 404 — AC-62
- Its trail is kept (activity has no FK on its subject) and ends with the `deleted` event; no route shows it — AC-62
- A note carries no documents, so no stored object is involved — ADR-0002 rule 6

### Free to decide

Problem `type` URIs, OpenAPI summary.

### Checks

- **C196** (AC-62) the author deletes → 204; `GET /notes` omits it; `GET /notes/:id` → 404 · `integration`
- **C197** (AC-62) after deletion, `listActivityOfDeleted` returns every earlier event of the note, and the last is `deleted` with the author and the instant · `integration`
- **C198** (AC-60, AC-62) another active member's DELETE → 403 problem; the note still lists and opens; no `deleted` event · `integration`
- **C199** (AC-13, AC-62) deleting workspace B's note with A's session → 404; B's note and trail unchanged · `integration`

### Surface, size, done

- **Surface:** `packages/core/{notes,activity}/`, `apps/api/src/modules/notes`, `apps/api/test`
- **Size:** about 150 lines; backend family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
