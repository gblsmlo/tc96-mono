import { useMutation } from '@tanstack/react-query'
import type { Task } from '@tc96/tasks/contract'
import { Checkbox } from '@tc96/ui/checkbox'
import { useState } from 'react'
import { useWorkspace } from '../../../layouts/workspace-layout'
import { isForbidden } from '../../core'
import { tasksMutations } from '../lib/tasks-mutations'
import { tasksVocabulary } from '../vocabulary'

/**
 * Marks a task done or not done. A saved change posts a notice to the workspace layout and invalidates the tasks
 * queries, so the screen shows what the api holds; a refusal shows its reason beside the box.
 */
export function TaskCompletedToggle({ task }: { task: Task }) {
  const notify = useWorkspace((state) => state.notify)
  const [failure, setFailure] = useState<string>()
  const update = useMutation(tasksMutations.update)

  const toggle = async (completed: boolean) => {
    setFailure(undefined)
    try {
      const result = await update.mutateAsync({ id: task.id, patch: { completed } })
      if (result === 'not-found') return setFailure(tasksVocabulary.notFound)
      if (isForbidden(result)) return setFailure(tasksVocabulary.forbidden)
      notify(tasksVocabulary.toggled(result.completed))
    } catch {
      setFailure(tasksVocabulary.saveFailed)
    }
  }

  return (
    <span className="flex items-center gap-2">
      <Checkbox
        aria-label={task.completed ? tasksVocabulary.completed : tasksVocabulary.open}
        checked={task.completed}
        onCheckedChange={(checked) => void toggle(checked)}
      />
      {failure ? <span role="alert">{failure}</span> : null}
    </span>
  )
}
