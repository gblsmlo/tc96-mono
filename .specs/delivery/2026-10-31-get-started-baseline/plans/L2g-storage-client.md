---
layer: L2g
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L1a]
status: Approved
---

**Goal.** The api's composition root builds an optional R2 client from its own env that signs upload and download
URLs under workspace keys, reads a stored object's size and deletes an object.

**Skills.** `tc96-backend:bun-runtime`, `tc96-backend:bun-test-build`

**Consumes.**
- test environment — `plans/L1a-test-harness.md#provides`

### Provides

- `@tc96/storage`:
  `StorageConfig { accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string }`;
  `StorageClient { presignUpload(key, { contentType: string; expiresIn?: number }): string; presignDownload(key, { fileName?: string; expiresIn?: number }): string; stat(key): Promise<{ size: number } | null>; deleteObject(key): Promise<void> }`;
  `createStorageClient(config: StorageConfig, s3Factory?): StorageClient`;
  `createOptionalStorageClient(config: Partial<StorageConfig>): StorageClient | null`;
  `documentKey(organizationId: number, documentId: number): string` → `org/<organizationId>/<documentId>`;
  `StorageKeyError`.

### Must hold

- Private R2 bucket through `Bun.S3Client`; presign is local — ADR-0003 Decision
- `stat` is one HEAD and answers `null` for a missing object — ADR-0003 Decision (Q13)
- Reads no env, imports no `@tc96/env` and no core package — ADR-0003 invariants, AGENTS env rule
- Keys `org/<organizationId>/<documentId>`; the user's file name never enters a key — ADR-0003 Decision
- Expiry 300 s by default, 3600 s at most — ADR-0003 Decision

### Free to decide

The fake S3 factory, error types beyond `StorageKeyError`, `Content-Disposition` on downloads, and which error of
`S3File.stat()` maps to `null` (gap Q20, confirmed against R2 in L6).

### Checks

- **I10** (—) `packages/infra/storage/src` holds no `process.env`, `Bun.env`, `import.meta.env`, `@tc96/env` or core import · `static`
- **I11** (—) `createOptionalStorageClient({})` and each config missing one of the four values → `null`; a full one → a client · `unit`
- **I12** (—) `documentKey(7, 42)` → `org/7/42`; an empty, `..` or `a/b` segment throws `StorageKeyError` before signing; every client call refuses a key not starting with `org/` · `unit`
- **I13** (—) `X-Amz-Expires` is 300 for no, `0` or `-1` expiry, 3600 for 7200, 600 for 600 · `unit`
- **I48** (—) on the fake factory, `stat` answers `{ size }` for an existing key, `null` for a missing one, and refuses a key outside `org/` · `unit`
- **C57** (AC-54) a presigned URL targets `<accountId>.r2.cloudflarestorage.com` and the configured bucket, with fake credentials and no network · `unit`

### Surface, size, done

- **Surface:** `packages/infra/storage/`
- **Size:** about 220 lines; backend infra family; G3 (signed URLs)
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
