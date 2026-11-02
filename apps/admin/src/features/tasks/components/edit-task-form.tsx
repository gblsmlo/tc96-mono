import { useSuspenseQuery } from '@tanstack/react-query'
import type { TaskResponse } from '@tc96/tasks/contract'
import { Button } from '@tc96/ui/button'
import { useForm } from 'react-hook-form'
import { problemMessage, toProblem } from '../../core'
import { taskQueries } from '../api/task-queries'
import { useTasksApi } from '../api/tasks-api'
import { useUpdateTask } from '../api/use-task-mutations'
import { taskMessages } from '../config/messages'
import { activeAssignees } from '../lib/assignees'
import { changedFields, type TaskFormValues, taskFormResolver, toFormValues } from '../lib/task-form'
import { TaskFields } from './task-fields'

type EditTaskFormProps = {
  task: TaskResponse
  /** Only the creator changes the visibility and the assignee (AC-26). */
  isCreator: boolean
  /** The api answered 403 to a change the page offered: the page shows the permission surface. */
  onForbidden: () => void
}

/**
 * The edit form of a task the viewer may change. The fields start from the stored task and follow it when it
 * refetches, keeping what the user is typing (RHF-BRIDGE-03). Submit sends only the fields that changed. A refused
 * assignee (422) keeps the previous one on screen and says why on the field (AC-24); a 403 is the page's permission
 * surface (AC-25).
 */
export function EditTaskForm({ task, isCreator, onForbidden }: EditTaskFormProps) {
  const api = useTasksApi()
  const { data: members } = useSuspenseQuery(taskQueries.members(api))
  const update = useUpdateTask(task.id)
  const stored = toFormValues(task)
  const form = useForm<TaskFormValues>({
    resolver: taskFormResolver,
    defaultValues: stored,
    values: stored,
    resetOptions: { keepDirtyValues: true },
  })
  const {
    handleSubmit,
    setError,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = form

  const onSubmit = handleSubmit(async (values) => {
    clearErrors('root.server')
    const changes = changedFields(stored, values, isCreator)
    if (Object.keys(changes).length === 0) return
    try {
      await update.mutateAsync(changes)
    } catch (error) {
      const problem = toProblem(error)
      if (problem.status === 403) return onForbidden()
      const message = problemMessage(problem, taskMessages)
      if (problem.errors?.[0]?.path[0] === 'assigneeUserId') {
        setValue('assigneeUserId', stored.assigneeUserId)
        setError('assigneeUserId', { type: 'server', message })
      } else {
        setError('root.server', { message })
      }
    }
  })

  return (
    <form aria-label="Editar tarefa" className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
      <TaskFields
        assignees={activeAssignees(members)}
        creatorFieldsLocked={!isCreator}
        form={form}
        storedAssigneeId={task.assigneeUserId}
      />
      {errors.root?.server ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {errors.root.server.message}
        </p>
      ) : null}
      <div>
        <Button loading={isSubmitting} type="submit">
          Salvar
        </Button>
      </div>
    </form>
  )
}
