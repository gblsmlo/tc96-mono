import { and, asc, eq } from 'drizzle-orm'
import type { Database } from '../clients/postgres'
import { recordLinks, records, tasks } from '../schemas'

/** The workspace and the member that creates the task when none was seeded. */
export type LinksSeedPeople = { organizationId: number; ownerId: number }

// One link between a seeded task and a seeded agenda entry. Run after `seedAgenda`; it takes the workspace's first
// task, and writes a minimal one when no task was seeded. The core package tests the row against its contract.
export async function seedLinks(db: Database, { organizationId, ownerId }: LinksSeedPeople) {
  const first = async (type: 'task' | 'agenda_entry') => {
    const [row] = await db
      .select({ id: records.id })
      .from(records)
      .where(and(eq(records.organizationId, organizationId), eq(records.type, type)))
      .orderBy(asc(records.id))
      .limit(1)
    return row?.id
  }

  const entryId = await first('agenda_entry')
  if (entryId === undefined) throw new Error('seed: links need an agenda entry, run seedAgenda first')
  let taskId = await first('task')
  if (taskId === undefined) {
    const [record] = await db.insert(records).values({ type: 'task', organizationId }).returning({ id: records.id })
    if (!record) throw new Error('seed: task record not created')
    await db
      .insert(tasks)
      .values({ id: record.id, organizationId, title: 'Preparar a reunião', createdByUserId: ownerId })
    taskId = record.id
  }
  await db.insert(recordLinks).values({ organizationId, fromRecordId: taskId, toRecordId: entryId })
}
