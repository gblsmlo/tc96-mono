import type { Task } from '@tc96/tasks/contract'
import { useCallback, useEffect, useState } from 'react'
import { getTask, type TasksFailure } from '../lib/tasks-requests'

/** What the single task screen shows: the request in flight, the task, or why there is none. */
export type TaskView =
  { status: 'loading' } | { status: 'ready'; task: Task } | { status: 'failed'; failure: TasksFailure }

/** The task id of a query string (`?id=7`): a positive integer, or `null` for a missing or malformed one. */
export function taskIdOf(search: string): number | null {
  const id = Number(new URLSearchParams(search).get('id'))
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

/**
 * The task `id`, read from the api. `undefined` waits (the id is not known before hydration), and `null` is a task
 * that cannot exist, answered as not found without a request. `replace` shows a task the screen just changed.
 */
export function useTask(id: number | null | undefined) {
  const [view, setView] = useState<TaskView>({ status: 'loading' })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (id === undefined) return
    if (id === null) {
      setView({ status: 'failed', failure: 'not-found' })
      return
    }
    let current = true
    void getTask(id).then((result) => {
      if (!current) return
      setView(result.ok ? { status: 'ready', task: result.value } : { status: 'failed', failure: result.failure })
    })
    return () => {
      current = false
    }
  }, [id, version])

  const reload = useCallback(() => setVersion((value) => value + 1), [])
  const replace = useCallback((task: Task) => setView({ status: 'ready', task }), [])
  return { view, reload, replace }
}
