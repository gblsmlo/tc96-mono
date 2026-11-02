import type { SavedViewConfiguration } from '@tc96/saved-views/contract/query'
import { appliedTagId } from '../../saved-views'
import { type TasksSearch, taskLayouts } from './search'

type TaskSort = NonNullable<TasksSearch['sort']>

// The list's sort values and the stored `{ field, direction }` they stand for: a table both ways, so no field name is
// ever built from a string.
const VIEW_SORTS = {
  dueAt: { field: 'dueAt', direction: 'asc' },
  '-dueAt': { field: 'dueAt', direction: 'desc' },
  createdAt: { field: 'createdAt', direction: 'asc' },
  '-createdAt': { field: 'createdAt', direction: 'desc' },
  title: { field: 'title', direction: 'asc' },
  '-title': { field: 'title', direction: 'desc' },
} as const satisfies Record<TaskSort, NonNullable<SavedViewConfiguration['sort']>>

const sortOf = (stored: SavedViewConfiguration['sort']): TaskSort | undefined =>
  (Object.keys(VIEW_SORTS) as TaskSort[]).find(
    (key) => VIEW_SORTS[key].field === stored?.field && VIEW_SORTS[key].direction === stored.direction,
  )

/**
 * The tasks list as a saved view, and back. A view stores the filters (status, tag, text), the sort and the layout;
 * the page, the archived toggle and the page size are the screen's own and stay out. Applying a view clears what it
 * leaves out and goes back to the first page, so the list is the one that was saved (AC-43).
 */
export const tasksSavedView = {
  collection: 'task',
  toConfiguration: (search: TasksSearch): SavedViewConfiguration => ({
    filters: {
      ...(search.status ? { status: search.status } : {}),
      ...(search.tag ? { tagIds: [search.tag] } : {}),
      ...(search.q ? { search: search.q } : {}),
    },
    sort: search.sort ? VIEW_SORTS[search.sort] : null,
    layout: search.layout,
  }),
  /** `catalog` is the ids of the tags that exist: a stored tag that is not among them is cleared. */
  toSearch: (
    configuration: SavedViewConfiguration,
    current: TasksSearch,
    catalog?: readonly number[],
  ): TasksSearch => ({
    ...current,
    archived: 'exclude',
    status: configuration.filters.status,
    tag: appliedTagId(configuration.filters.tagIds, catalog),
    q: configuration.filters.search,
    sort: sortOf(configuration.sort),
    layout: taskLayouts.find((layout) => layout === configuration.layout) ?? 'list',
    offset: 0,
  }),
} as const
