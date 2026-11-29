import type { TaskPage } from '@tc96/tasks/contract'
import { useCallback, useEffect, useState } from 'react'
import { TASKS_PAGE_SIZE } from '../../../config/constants'
import { listTasks, type TasksFailure } from '../lib/tasks-requests'

/** What the tasks screen shows: the request in flight, the page, or why there is no page. */
export type TasksView =
  { status: 'loading' } | { status: 'ready'; page: TaskPage } | { status: 'failed'; failure: TasksFailure }

/**
 * The page of tasks that starts at `offset`, read from the api when the screen mounts, when `offset` changes and when
 * `reload` is called. An answer that arrives after the screen moved on (a newer offset, an unmount) is dropped.
 */
export function useTasks(offset: number) {
  const [view, setView] = useState<TasksView>({ status: 'loading' })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let current = true
    void listTasks({ limit: TASKS_PAGE_SIZE, offset }).then((result) => {
      if (!current) return
      setView(result.ok ? { status: 'ready', page: result.value } : { status: 'failed', failure: result.failure })
    })
    return () => {
      current = false
    }
  }, [offset, version])

  const reload = useCallback(() => setVersion((value) => value + 1), [])
  return { view, reload }
}
