import { and, asc, eq, inArray } from 'drizzle-orm'
import type { Database } from '../clients/postgres'
import { recordTags, records, tags } from '../schemas'

// A small catalog, written the way the contract stores it: `normalizedName` is the name trimmed and lower-cased
// (the names are plain, so the rule is applied by hand: this package knows no core package). The core package
// tests the rows against its contract.
export const SEED_TAGS = [
  { name: 'Urgente', normalizedName: 'urgente', color: 'red' },
  { name: 'Cliente', normalizedName: 'cliente', color: 'blue' },
  { name: 'Financeiro', normalizedName: 'financeiro', color: 'green' },
  { name: 'Reunião', normalizedName: 'reunião', color: 'purple' },
] as const

// The catalog of one workspace, applied round-robin to the tasks and agenda entries it already has (this layer seeds
// no record, so the applications appear once a layer that seeds records runs first). Returns the tag ids.
export async function seedTags(db: Database, organizationId: number): Promise<number[]> {
  const inserted = await db
    .insert(tags)
    .values(SEED_TAGS.map((tag) => ({ ...tag, organizationId })))
    .returning({ id: tags.id })
  const ids = inserted.map((row) => row.id)
  const taggable = await db
    .select({ id: records.id })
    .from(records)
    .where(and(eq(records.organizationId, organizationId), inArray(records.type, ['task', 'agenda_entry'])))
    .orderBy(asc(records.id))
  if (taggable.length > 0) {
    await db.insert(recordTags).values(
      taggable.map((record, index) => ({
        organizationId,
        recordId: record.id,
        tagId: ids[index % ids.length] as number,
      })),
    )
  }
  return ids
}
