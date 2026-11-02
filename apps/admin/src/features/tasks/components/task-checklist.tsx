import { useSuspenseQuery } from '@tanstack/react-query'
import { checklistItemInput } from '@tc96/tasks/contract/query'
import { Button } from '@tc96/ui/button'
import { Input } from '@tc96/ui/input'
import { useActionState } from 'react'
import { problemMessage, toProblem } from '../../core'
import { taskQueries } from '../api/task-queries'
import { useTasksApi } from '../api/tasks-api'
import { useChecklistMutations } from '../api/use-task-mutations'
import { taskMessages } from '../config/messages'
import { CheckboxRow } from './form-controls'

type TaskChecklistProps = {
  taskId: number
  /** Creator and assignee work the list; everyone else reads it (AC-29). */
  canEdit: boolean
  onForbidden: () => void
}

/**
 * The checklist of a task, in the order the items were added (the api answers them in that order). A writer adds,
 * checks, unchecks and removes items; a reader sees the items and whether each is done. A 403 hands the page its
 * permission surface; any other refusal shows as pt-BR text under the list.
 */
export function TaskChecklist({ taskId, canEdit, onForbidden }: TaskChecklistProps) {
  const api = useTasksApi()
  const { data } = useSuspenseQuery(taskQueries.checklist(taskId, api))
  const items = data ?? []
  const { add, patch, remove } = useChecklistMutations(taskId)

  // The add form is a native action: one text field, validated by the contract's `checklistItemInput`.
  const [addError, addAction] = useActionState(async (_previous: string | null, formData: FormData) => {
    const parsed = checklistItemInput.safeParse({ title: formData.get('title') })
    if (!parsed.success) return 'Informe o texto do item.'
    try {
      await add.mutateAsync(parsed.data)
      return null
    } catch (error) {
      const problem = toProblem(error)
      if (problem.status === 403) {
        onForbidden()
        return null
      }
      return problemMessage(problem, taskMessages)
    }
  }, null)

  const failure = patch.error ?? remove.error
  const failureProblem = failure ? toProblem(failure) : null
  const failureMessage =
    failureProblem && failureProblem.status !== 403 ? problemMessage(failureProblem, taskMessages) : null
  const refused = (error: unknown) => {
    if (toProblem(error).status === 403) onForbidden()
  }

  return (
    <section aria-labelledby="task-checklist-title" className="flex flex-col gap-3">
      <h2 className="font-medium text-base" id="task-checklist-title">
        Lista de verificação
      </h2>
      {items.length === 0 ? <p className="text-muted-foreground text-sm">Nenhum item ainda.</p> : null}
      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const done = item.completedAt !== null
          return (
            <li className="flex items-center justify-between gap-2" key={item.id}>
              {canEdit ? (
                <CheckboxRow
                  checked={done}
                  label={item.title}
                  onChange={() =>
                    patch.mutate({ itemId: item.id, changes: { completed: !done } }, { onError: refused })
                  }
                />
              ) : (
                <span className="text-sm">
                  {item.title}
                  {done ? ' (concluído)' : ''}
                </span>
              )}
              {canEdit ? (
                <Button
                  aria-label={`Remover ${item.title}`}
                  onClick={() => remove.mutate(item.id, { onError: refused })}
                  size="xs"
                  variant="ghost"
                >
                  Remover
                </Button>
              ) : null}
            </li>
          )
        })}
      </ul>
      {failureMessage ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {failureMessage}
        </p>
      ) : null}
      {canEdit ? (
        <form action={addAction} className="flex items-start gap-2">
          <Input aria-label="Novo item" autoComplete="off" name="title" placeholder="Novo item" type="text" />
          <Button type="submit">Adicionar</Button>
        </form>
      ) : null}
      {addError ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {addError}
        </p>
      ) : null}
    </section>
  )
}
