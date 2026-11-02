import { listTasksQuery } from '@tc96/tasks/contract/query'
import { z } from 'zod'

const shape = listTasksQuery.shape

/** How the list is laid out: rows, or columns by status. It is the screen's, not the api's, and a saved view keeps it. */
export const taskLayouts = ['list', 'board'] as const

/**
 * The search params of `/$slug/tasks`: the contract's `listTasksQuery`, each key with its default for an absent value and
 * a fallback for an invalid one (TSR-SEARCH-03), so a hand-edited URL never breaks the screen. The URL owns the filter,
 * the archived toggle and the page (REACT-PAT-10).
 */
export const tasksSearchSchema = z.object({
  archived: shape.archived.catch('exclude'),
  tag: shape.tag.catch(undefined),
  status: shape.status.catch(undefined),
  q: shape.q.catch(undefined),
  sort: shape.sort.catch(undefined),
  layout: z.enum(taskLayouts).default('list').catch('list'),
  limit: shape.limit.catch(25),
  offset: shape.offset.catch(0),
})

export type TasksSearch = z.output<typeof tasksSearchSchema>
