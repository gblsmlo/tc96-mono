---
layer: L1f
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L1e]
status: Approved
---

**Goal.** The documents and activity repositories, routes and admin forms code against their tables and contracts.

**Skills.** `tc96-backend:drizzle-zod`, `tc96-backend:bun-test-build`

**Consumes.**
- `records`, `RecordRef`, `instantSchema`, parity checks — `plans/L1c-workspace-records-model.md#provides`

### Provides

- Tables: `documents { id (PK, FK → records.id cascade), organizationId, targetRecordId, (organizationId,
  targetRecordId) → records(organizationId, id) on delete cascade, kind 'file'|'link', status 'pending'|'available',
  name, url | null, sizeBytes | null (declared at reserve, replaced by the stored size at confirm), contentType | null,
  createdByUserId → users, confirmedAt | null, timestamps }`;
  `activity_events` (ADR-0002's `activity` table) `{ id, organizationId → organizations, recordType recordType,
  recordId (no FK), actorType 'user'|'system', actorUserId | null, action, changes jsonb, documentName | null, at }`.
- `@tc96/documents/contract/query` (table-free): `DOCUMENT_QUOTA_BYTES = 5 * 1024 ** 3`; `documentFieldRules`;
  `createLinkInput { kind: 'link', target: RecordRef, name, url }`; `reserveFileInput { kind: 'file', target: RecordRef,
  name, sizeBytes, contentType }`; `documentParams { id }`, `listDocumentsQuery { recordType, recordId }`.
- `@tc96/documents/contract` (table-bound): `documentBody` (the union) from the same rules;
  `documentResponse { id, kind, status, name, url?, sizeBytes?, contentType?, target: RecordRef, createdBy, confirmedAt, createdAt }`;
  `reservedDocumentResponse = documentResponse & { uploadUrl: string }`; `downloadResponse { url: string }`.
- `@tc96/activity/contract`: `ActivityChange { field: string; from: unknown; to: unknown }`;
  `activityEventResponse { id, at, action, actor: { id, name } | null, changes: ActivityChange[], documentName: string | null }`;
  actions include `document_attached` and `document_removed`.

### Must hold

- Document targets are FKs to `records`, never one column per target — ADR-0002 §3
- The activity subject is `record_type` + `record_id` with no FK to `records`, so the trail outlives its record; its
  workspace key stays a plain FK — ADR-0002 rule 3 exception, AC-62
- Activity subjects are tasks, agenda entries and notes; a document's events are written on its target's trail with
  the document's name — AC-38, AC-61
- `status = 'available'` iff `confirmedAt` is set; a link is available on creation — AC-33, AC-35
- A file's declared size is between 0 and the quota — AC-36
- A link's url is `http` or `https` — AC-35
- Write rules once in `query.ts` — ADR-0006 Decision

### Free to decide

Other action names, name length limits, contentType rules, indexes.

### Checks

- **C15** (AC-36) `sizeBytes` `5 × 1024³` accepted, `5 × 1024³ + 1` refused, `-1` refused · `unit`
- **C16** (AC-35) url `https://example.com/a` accepted; `javascript:alert(1)`, `ftp://x`, empty refused · `unit`
- **C17** (AC-33) the database refuses a document row with `status = 'available'` and no `confirmedAt`, and one
  with `confirmedAt` and `status = 'pending'` · `integration`

### Surface, size, done

- **Surface:** `packages/infra/database/{src/schemas,drizzle}`, `packages/core/{documents,activity}/src/contract/`, their `test/`;
  widened by the owner on 2026-10-31: a table-free `packages/core/records/src/contract/query.ts` (`RECORD_TYPES` `as const`,
  `recordTypeSchema`, `recordRef`), pinned to the `record_type` enum by I47, and its test, so the table-free `target`
  of documents takes a `RecordRef` (ADR-0006; the registry package is not under I04)
- **Size:** about 260 lines; backend persistence family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
