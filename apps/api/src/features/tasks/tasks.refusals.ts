import { problem } from '../../utils/problem'

/** A task that is not found: an unknown id, or a task of another organization. */
export type TasksRefusal = 'not-found'

/** One status and one Problem Details body per refusal (DF-MONO-06). */
export function tasksProblem(refusal: TasksRefusal, { id }: { id: number }) {
  switch (refusal) {
    case 'not-found':
      return { status: 404, body: problem(404, 'Task not found', { detail: `No task with id ${id}` }) } as const
  }
}
