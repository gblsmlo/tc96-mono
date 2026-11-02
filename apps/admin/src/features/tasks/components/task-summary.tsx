import type { TaskResponse } from '@tc96/tasks/contract'
import type { MemberResponse } from '@tc96/workspaces/contract'
import type { ReactNode } from 'react'
import { priorityLabel, recurrenceLabel, statusLabel, typeLabel, visibilityLabel } from '../config/vocabulary'
import { assigneeName } from '../lib/assignees'
import { formatInstant } from '../lib/format'
import { richTextToText } from '../lib/task-form'

const Row = ({ term, children }: { term: string; children: ReactNode }) => (
  <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
    <dt className="w-40 shrink-0 text-muted-foreground text-sm">{term}</dt>
    <dd className="text-sm">{children}</dd>
  </div>
)

const none = <span className="text-muted-foreground">Não informado</span>

/** Every field of a task as read-only text, for a member who may read the task and not change it (AC-25). */
export function TaskSummary({ task, members }: { task: TaskResponse; members: readonly MemberResponse[] }) {
  const description = richTextToText(task.body)
  const reminders = task.reminderOffsetsMinutes
  return (
    <dl className="flex flex-col gap-3">
      <Row term="Tipo">{typeLabel(task.taskType)}</Row>
      <Row term="Status">{statusLabel(task.status)}</Row>
      <Row term="Prioridade">{priorityLabel(task.priority)}</Row>
      <Row term="Responsável">{assigneeName(members, task.assigneeUserId) ?? none}</Row>
      <Row term="Visibilidade">{visibilityLabel(task.visibility)}</Row>
      <Row term="Início">{task.startAt ? formatInstant(task.startAt, task.isAllDay) : none}</Row>
      <Row term="Fim">{task.endAt ? formatInstant(task.endAt, task.isAllDay) : none}</Row>
      <Row term="Prazo">{task.dueAt ? formatInstant(task.dueAt) : none}</Row>
      <Row term="Repetição">
        {task.recurrenceFrequency
          ? `${recurrenceLabel(task.recurrenceFrequency)}, a cada ${task.recurrenceInterval ?? 1}${
              task.recurrenceUntil ? `, até ${formatInstant(task.recurrenceUntil, true)}` : ''
            }`
          : none}
      </Row>
      <Row term="Lembretes">
        {reminders.length > 0 ? `${reminders.join(', ')} minutos antes` : none}
        {task.recurrenceFrequency || reminders.length > 0 ? (
          <span className="block text-muted-foreground text-xs">
            Ficam apenas registrados: nenhuma ocorrência é criada e nenhum lembrete é enviado.
          </span>
        ) : null}
      </Row>
      <Row term="Descrição">{description ? <span className="whitespace-pre-line">{description}</span> : none}</Row>
    </dl>
  )
}
