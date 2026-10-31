---
layer: L1e
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L1d]
status: Approved
---

**Goal.** The agenda and notes repositories, routes and admin forms code against their tables and contracts.

**Skills.** `tc96-backend:drizzle-zod`, `tc96-backend:bun-test-build`

**Consumes.**
- `records`, `organizations`, `richTextSchema`, `instantSchema`, parity checks — `plans/L1c-workspace-records-model.md#provides`

### Provides

- Tables: `agenda_entries { id (PK, FK → records.id cascade), organizationId, organizerUserId → users, title,
  startsAt, endsAt, isAllDay, description | null, location | null, cancelledAt | null, timestamps }`;
  `notes { id (PK, FK → records.id cascade), organizationId, ownerUserId → users, title, body rich text, timestamps }`.
- `@tc96/agenda/contract/query` (table-free): `agendaFieldRules`, `createAgendaInput`, `updateAgendaInput`;
  `listAgendaQuery { from, to, tag? }`, `agendaParams { id }`. `@tc96/agenda/contract`: `createAgendaBody`,
  `updateAgendaBody` from the same rules, `agendaResponse` (with `organizerUserId`, `cancelledAt`).
- `@tc96/notes/contract/query`: `noteFieldRules`, `createNoteInput { title, body }`, `updateNoteInput`;
  `listNotesQuery { limit, offset }`, `noteParams { id }`. `@tc96/notes/contract`: `createNoteBody`, `updateNoteBody`,
  `noteResponse` (with `ownerUserId`).

### Must hold

- `notes` carries `organization_id`, which SOURCE lacked — ADR-0001 §2
- An entry's end is not before its start — AC-30
- A cancelled entry keeps its row with `cancelledAt`; no delete schema for agenda — AC-30
- A note body is rich text that survives a round trip unchanged — AC-31
- Responses carry the organizer and the author, so the admin can tell who may change them — AC-60
- A deleted note keeps its trail because activity holds no FK on its subject (L1f), so `notes` needs no deleted
  marker — ADR-0002 rule 3 exception, AC-62
- Write rules once in `query.ts` — ADR-0006 Decision

### Free to decide

Optional columns beyond the ones above that SOURCE has and no client field needs; indexes; title length limits.

### Checks

- **C13** (AC-30) `endsAt` one minute before `startsAt` refused; equal accepted; one minute after accepted · `unit`
- **C14** (AC-31) `richTextSchema` accepts a body with a heading, bold and italic marks and a bulleted list; refuses a
  non-array, a node without `children`, and a text leaf without `text` · `unit`

### Surface, size, done

- **Surface:** `packages/infra/database/{src/schemas,drizzle}`, `packages/core/{agenda,notes}/src/contract/`, their `test/`
- **Size:** about 220 lines; backend persistence family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
