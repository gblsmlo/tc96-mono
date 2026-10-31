import type { Database } from '@tc96/database'
import { records } from '@tc96/database/schemas'
import { and, eq } from 'drizzle-orm'
import type { RecordRef, RecordType, Scope } from './contract'

// The registry's writes (ADR-0002 §2). A domain package creates its row and the `records` row in one transaction:
// it opens it, calls `createRecord(tx, ...)` for the id, and inserts its own row with that id. Deletion goes through
// `records` alone: the domain row, tag applications, links and documents follow by their cascading foreign keys.
// The activity trail has no FK to `records`, so it stays (ADR-0002 rule 3 exception).

// `tx` is a transaction the caller opened: the `records` row is worth nothing without the domain row beside it.
export async function createRecord(tx: Database, scope: Scope, type: RecordType): Promise<number> {
  const [row] = await tx
    .insert(records)
    .values({ type, organizationId: scope.organizationId })
    .returning({ id: records.id })
  if (!row) throw new Error('records: the insert returned no row')
  return row.id
}

// Another workspace's record, or one that is not there, is `'not-found'` (ADR-0001 §3). One statement, so atomic.
export async function deleteRecord(db: Database, scope: Scope, ref: RecordRef): Promise<true | 'not-found'> {
  const deleted = await db
    .delete(records)
    .where(and(eq(records.id, ref.id), eq(records.type, ref.type), eq(records.organizationId, scope.organizationId)))
    .returning({ id: records.id })
  return deleted.length > 0 ? true : 'not-found'
}
