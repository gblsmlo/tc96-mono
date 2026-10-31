---
layer: L3g
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L3e, L3f]
status: Approved
---

**Goal.** The member who attached a document removes it from its task or agenda entry; a `204` means the bytes are
gone and the file can no longer be downloaded.

**Skills.** `tc96-backend:drizzle-mutation`, `tc96-backend:elysia-build`, `tc96-core:http-contract`,
`tc96-backend:bun-test-build`

**Consumes.**
- documents repository, `getDownloadable` — `plans/L2h-documents-repository.md#provides`
- `deleteRecord`, `recordActivity` — `plans/L2c-records-activity-core.md#provides`
- `StorageClient.deleteObject`, `documentKey` — `plans/L2g-storage-client.md#provides`
- documents routes — `plans/L3e-documents-routes.md#provides`; `DELETE` allowlist I50 — `plans/L3f-cross-cutting-routes.md#provides`

### Provides

- `removeDocument(db, scope, id, { readable; storage: Pick<StorageClient, 'deleteObject'> | null }): Promise<true | 'not-found' | 'forbidden' | 'storage-unavailable' | 'storage-failed'>`
- `DELETE /documents/:id` under `{ workspace: true }` → 204 | 403 `forbidden` | 404 | 500 | 502 `storage-failed` |
  503 `storage-unavailable`

### Must hold

- Read and authorize first: only the uploader removes; another reader gets 403, a non-reader 404 — AC-63, AC-32, ADR-0003 Decision
- A file: `deleteObject` on `org/<organizationId>/<documentId>` first, with no transaction or row lock held across the
  call to R2; only then one short transaction writes the `document_removed` event on the target's trail and calls
  `deleteRecord` — ADR-0003 Decision (removal), ADR-0002 rules 2 and 6
- The object delete fails → 502 `storage-failed`, nothing committed, no event, the document still listed and
  downloadable — ADR-0003 Decision
- The object is gone and the commit fails → 500; the document stays listed, and a retry of the same `DELETE`
  completes it — ADR-0003 Decision
- Storage `null`: a file → 503 `storage-unavailable`, the document unchanged; a link has no object and is removed
  (204) — AC-63, AC-34
- A `pending` file is removed the same way — ADR-0003 Decision
- The removal writes one event, with the document's name, on the target's trail — AC-61

### Free to decide

How the commit failure is provoked in tests, the problem `type` URIs.

### Checks

- **C191** (AC-63) the uploader removes a file → 204; the fake's `deleteObject` asserts the document row still exists when it runs and records `org/<A>/<id>`; afterwards the row is gone, the record's list omits it and download → 404 · `integration`
- **C192** (AC-63) another member who reads the task → 403; one who cannot read a `restricted` target → 404; the document stays and `deleteObject` is never called · `integration`
- **C193** (AC-63) storage `null`: removing a file → 503 problem, the document stays; removing a link → 204 · `integration`
- **C194** (AC-63) the fake's `deleteObject` throws → 502 `storage-failed` problem; the document is still listed and downloadable; no `document_removed` event exists · `integration`
- **C195** (AC-61) a removal adds one `document_removed` event with the document's name to the task's trail · `integration`
- **C216** (AC-63) the object delete succeeds and the transaction then fails → 500, the document still listed; repeating the same `DELETE` → 204 (the idempotent `deleteObject` runs again) and the row is gone · `integration`
- **C217** (AC-63) the uploader removes a `pending` file (reserved, never confirmed) → 204, `deleteObject` called with its key, the row gone · `integration`

### Surface, size, done

- **Surface:** `packages/core/documents/` (removal only), `apps/api/src/modules/documents`, `apps/api/test`
- **Size:** about 200 lines; backend family; G3 (file access, stored objects)
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
