import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { tasksQueries } from '../lib/tasks-queries'
import { TasksPage } from '../pages/tasks-page'

const route = getRouteApi('/_authed/tasks/')

/** Reads the URL and the cache the loader filled, and hands the page plain props, so the page renders in a test. */
export function TasksRoutePage() {
  const search = route.useSearch()
  const { data } = useSuspenseQuery(tasksQueries.list(search))
  return <TasksPage result={data} search={search} />
}
