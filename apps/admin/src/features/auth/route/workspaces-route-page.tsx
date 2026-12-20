import { useSuspenseQuery } from '@tanstack/react-query'
import { workspacesQueries } from '../lib/workspaces-queries'
import { WorkspacesPage } from '../pages/workspaces-page'

/** Reads the cache the loader filled and hands the page plain props, so the page renders in a test. */
export function WorkspacesRoutePage() {
  const { data } = useSuspenseQuery(workspacesQueries.list())
  return <WorkspacesPage result={data} />
}
