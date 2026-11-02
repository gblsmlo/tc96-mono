import type { TaskResponse } from '@tc96/tasks/contract'
import { Badge } from '@tc96/ui/badge'
import { priorityLabel, statusLabel, typeLabel } from '../config/vocabulary'
import { isTaskOverdue } from '../lib/overdue'

/**
 * The marks of a task: its type, status and priority, and "Atrasada" when it is overdue (a deadline in the past on a
 * task that is neither completed nor canceled, AC-28), and "Arquivada" when it is archived. The overdue mark is words,
 * not only colour.
 */
export function TaskBadges({ task, now }: { task: TaskResponse; now?: Date }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="outline">{typeLabel(task.taskType)}</Badge>
      <Badge variant="secondary">{statusLabel(task.status)}</Badge>
      {task.priority ? <Badge variant="info">{priorityLabel(task.priority)}</Badge> : null}
      {isTaskOverdue(task, now) ? <Badge variant="error">Atrasada</Badge> : null}
      {task.archivedAt ? <Badge variant="warning">Arquivada</Badge> : null}
    </div>
  )
}
