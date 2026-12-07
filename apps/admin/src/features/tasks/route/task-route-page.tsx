import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { parseTaskId } from '../lib/task-id'
import { tasksQueries } from '../lib/tasks-queries'
import { TaskSinglePage } from '../pages/task-single-page'

const route = getRouteApi('/_authed/tasks/$id')

/** Reads the id and the cache the loader filled; an id that is not a task's is the not-found page, with no query. */
export function TaskRoutePage() {
  const id = parseTaskId(route.useParams().id)
  return id === null ? <TaskSinglePage result={null} /> : <TaskQueryPage id={id} />
}

function TaskQueryPage({ id }: { id: number }) {
  const { data } = useSuspenseQuery(tasksQueries.detail(id))
  return <TaskSinglePage result={data} />
}
