import type { TaskResponse } from '@tc96/tasks/contract'
import { Button } from '@tc96/ui/button'
import { problemMessage, toProblem } from '../../core'
import { useSetTaskArchived } from '../api/use-task-mutations'
import { taskMessages } from '../config/messages'

/**
 * Archive or bring back a task. There is no delete: a task is archived and stays (AC-27). Only the creator may,
 * so for the assignee the button is shown and cannot be pressed (AC-26); a 403 is the page's permission surface.
 */
export function TaskArchiveControl({
  task,
  isCreator,
  onForbidden,
}: {
  task: TaskResponse
  isCreator: boolean
  onForbidden: () => void
}) {
  const archive = useSetTaskArchived(task.id)
  const archived = task.archivedAt !== null
  const problem = archive.error ? toProblem(archive.error) : null

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        disabled={!isCreator}
        loading={archive.isPending}
        onClick={() =>
          archive.mutate(!archived, {
            onError: (error) => {
              if (toProblem(error).status === 403) onForbidden()
            },
          })
        }
        variant="outline"
      >
        {archived ? 'Desarquivar tarefa' : 'Arquivar tarefa'}
      </Button>
      {isCreator ? null : <p className="text-muted-foreground text-xs">Só quem criou a tarefa pode arquivá-la.</p>}
      {problem && problem.status !== 403 ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {problemMessage(problem, taskMessages)}
        </p>
      ) : null}
    </div>
  )
}
