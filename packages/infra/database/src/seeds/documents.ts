import type { Database } from '../clients/postgres'
import { documents, members, records } from '../schemas'
import { and, asc, eq, inArray } from 'drizzle-orm'

// One link and one available file per seeded task and agenda entry, each created by an owner of the record's
// workspace. No task or entry is seeded here: those layers seed theirs, and this one reads the `records` rows they
// left, so it runs after them. The core package tests the rows against its contract (AC-50).
export async function seedDocuments(db: Database): Promise<number> {
  const targets = await db
    .select({ id: records.id, organizationId: records.organizationId })
    .from(records)
    .where(inArray(records.type, ['task', 'agenda_entry']))
    .orderBy(asc(records.id))
  let written = 0
  for (const target of targets) {
    const [owner] = await db
      .select({ userId: members.userId })
      .from(members)
      .where(and(eq(members.organizationId, target.organizationId), eq(members.role, 'owner')))
      .orderBy(asc(members.id))
    if (!owner) continue
    for (const kind of ['link', 'file'] as const) {
      const [record] = await db
        .insert(records)
        .values({ type: 'document', organizationId: target.organizationId })
        .returning({ id: records.id })
      if (!record) throw new Error('seed: document record not created')
      await db.insert(documents).values({
        id: record.id,
        organizationId: target.organizationId,
        targetRecordId: target.id,
        kind,
        status: 'available',
        name: kind === 'link' ? 'Referência' : 'Anexo.pdf',
        url: kind === 'link' ? 'https://example.com/referencia' : null,
        sizeBytes: kind === 'file' ? 2048 : null,
        contentType: kind === 'file' ? 'application/pdf' : null,
        createdByUserId: owner.userId,
        confirmedAt: new Date(),
      })
      written += 1
    }
  }
  return written
}
