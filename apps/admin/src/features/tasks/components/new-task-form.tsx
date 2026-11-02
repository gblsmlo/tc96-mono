import { useSuspenseQuery } from '@tanstack/react-query'
import type { TaskResponse } from '@tc96/tasks/contract'
import { Button } from '@tc96/ui/button'
import { useForm } from 'react-hook-form'
import { problemMessage, toProblem } from '../../core'
import { taskQueries } from '../api/task-queries'
import { useTasksApi } from '../api/tasks-api'
import { useCreateTask } from '../api/use-task-mutations'
import { taskMessages } from '../config/messages'
import { activeAssignees } from '../lib/assignees'
import { DEFAULT_TASK_FORM_VALUES, type TaskFormValues, taskFormResolver, toCreateInput } from '../lib/task-form'
import { TaskFields } from './task-fields'

/**
 * The create-task form. React Hook Form owns the capture and the submitting state; the contract's `createTaskInput`
 * validates, and the api's refusal (an assignee that is not an active member) lands on the assignee field. A new
 * task is `Outro`, `Pendente`, with no priority, until the user picks otherwise (AC-57, AC-58, AC-59).
 */
export function NewTaskForm({
  onCreated,
  onCancel,
}: {
  onCreated: (task: TaskResponse) => void
  onCancel: () => void
}) {
  const api = useTasksApi()
  const { data: members } = useSuspenseQuery(taskQueries.members(api))
  const create = useCreateTask()
  const form = useForm<TaskFormValues>({ resolver: taskFormResolver, defaultValues: DEFAULT_TASK_FORM_VALUES })
  const {
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = form

  const onSubmit = handleSubmit(async (values) => {
    try {
      onCreated(await create.mutateAsync(toCreateInput(values)))
    } catch (error) {
      const problem = toProblem(error)
      const message = problemMessage(problem, taskMessages)
      if (problem.errors?.[0]?.path[0] === 'assigneeUserId') {
        setValue('assigneeUserId', DEFAULT_TASK_FORM_VALUES.assigneeUserId)
        setError('assigneeUserId', { type: 'server', message })
      } else {
        setError('root.server', { message })
      }
    }
  })

  return (
    <form aria-label="Nova tarefa" className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
      <TaskFields assignees={activeAssignees(members)} creatorFieldsLocked={false} form={form} />
      {errors.root?.server ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {errors.root.server.message}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button loading={isSubmitting} type="submit">
          Criar tarefa
        </Button>
        <Button onClick={onCancel} variant="outline">
          Cancelar
        </Button>
      </div>
    </form>
  )
}
