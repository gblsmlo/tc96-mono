import type { Task } from '@tc96/tasks/contract'
import { Checkbox } from '@tc96/ui/checkbox'
import { useState } from 'react'
import { vocabulary } from '../../../config/vocabulary'
import { useWorkspace } from '../../../layouts/workspace-layout'
import { updateTask } from '../lib/tasks-requests'

/**
 * Marks a task done or not done. The saved task goes to `onSaved`, and a notice to the workspace layout; a refusal
 * shows its reason beside the box and changes nothing.
 */
export function TaskCompletedToggle({ task, onSaved }: { task: Task; onSaved: (task: Task) => void }) {
  const notify = useWorkspace((state) => state.notify)
  const [failure, setFailure] = useState<string>()

  const toggle = async (completed: boolean) => {
    setFailure(undefined)
    const result = await updateTask(task.id, { completed })
    if (!result.ok) return setFailure(vocabulary.tasks.error[result.failure])
    notify(vocabulary.tasks.toggled(result.value.completed))
    onSaved(result.value)
  }

  return (
    <span className="flex items-center gap-2">
      <Checkbox
        aria-label={task.completed ? vocabulary.tasks.completed : vocabulary.tasks.open}
        checked={task.completed}
        onCheckedChange={(checked) => void toggle(checked)}
      />
      {failure ? <span role="alert">{failure}</span> : null}
    </span>
  )
}
