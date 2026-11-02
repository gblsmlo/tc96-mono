import type { Database } from '../clients/postgres'
import { records, tasks } from '../schemas'
import type { SeededWorkspace } from './workspaces'

const DAY = 24 * 60 * 60 * 1000

type SeedTask = Omit<typeof tasks.$inferInsert, 'id' | 'organizationId' | 'createdByUserId'> & {
  creator?: 'owner' | 'admin' | 'member'
  assignee?: 'owner' | 'admin' | 'member'
}

// Tasks of the development workspace: every status, type and priority at least once, one overdue, one archived, one
// restricted. Fields beyond the contract's (`creator`, `assignee`) name who, by role; the rest is the task's own
// values, which the tasks package's test parses with its contract (AC-50). The dates are relative to the run.
export function seedTaskValues(now = new Date()): SeedTask[] {
  const at = (days: number) => new Date(now.getTime() + days * DAY)
  return [
    {
      title: 'Ligar para o cliente sobre a proposta',
      taskType: 'call',
      status: 'pending',
      priority: 'low',
      dueAt: at(2),
    },
    {
      title: 'Enviar o contrato revisado',
      taskType: 'email',
      status: 'in_progress',
      priority: 'medium',
      dueAt: at(1),
      assignee: 'member',
    },
    {
      title: 'Reunião de alinhamento semanal',
      taskType: 'meeting',
      status: 'pending',
      priority: 'high',
      startAt: at(1),
      endAt: new Date(at(1).getTime() + 60 * 60 * 1000),
      recurrenceFrequency: 'weekly',
      recurrenceInterval: 1,
      reminderOffsetsMinutes: [30, 10],
    },
    {
      title: 'Retomar contato com a equipe parceira',
      taskType: 'follow_up',
      status: 'completed',
      priority: 'urgent',
      completedAt: at(-1),
      assignee: 'admin',
    },
    { title: 'Organizar os arquivos do estúdio', taskType: 'internal_activity', status: 'canceled', priority: null },
    { title: 'Conferir os prazos do mês', taskType: 'other', status: 'pending', priority: null, dueAt: at(-3) },
    {
      title: 'Proposta antiga, guardada',
      taskType: 'other',
      status: 'completed',
      completedAt: at(-30),
      archivedAt: at(-7),
    },
    {
      title: 'Avaliação de desempenho da equipe',
      taskType: 'meeting',
      status: 'pending',
      visibility: 'restricted',
      creator: 'admin',
      assignee: 'member',
    },
  ]
}

// Each task is a record first (ADR-0002), then its row, created by the owner unless it says otherwise.
export async function seedTasks(db: Database, workspace: SeededWorkspace, now = new Date()): Promise<number[]> {
  const users = { owner: workspace.ownerId, admin: workspace.adminId, member: workspace.memberId }
  const ids: number[] = []
  for (const { creator = 'owner', assignee, ...values } of seedTaskValues(now)) {
    const [record] = await db
      .insert(records)
      .values({ type: 'task', organizationId: workspace.organizationId })
      .returning({ id: records.id })
    if (!record) throw new Error('seed: record not created')
    await db.insert(tasks).values({
      ...values,
      id: record.id,
      organizationId: workspace.organizationId,
      createdByUserId: users[creator],
      assigneeUserId: assignee ? users[assignee] : null,
    })
    ids.push(record.id)
  }
  return ids
}
