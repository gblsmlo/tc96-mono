import { DEFAULT_LAYOUT, type SavedViewConfiguration } from '@tc96/saved-views/contract/query'
import { appliedTagId } from '../../saved-views'
import type { AgendaSearch } from './search'

/**
 * The agenda as a saved view, and back. The agenda filters by tag only, has no sort of its own (entries run by start)
 * and one layout, so a view stores the tag. The month on screen is where the member is, not what the list is, so it
 * stays out and applying a view keeps it (AC-43).
 */
export const agendaSavedView = {
  collection: 'agenda_entry',
  toConfiguration: (search: AgendaSearch): SavedViewConfiguration => ({
    filters: search.tag ? { tagIds: [search.tag] } : {},
    sort: null,
    layout: DEFAULT_LAYOUT,
  }),
  /** `catalog` is the ids of the tags that exist: a stored tag that is not among them is cleared. */
  toSearch: (
    configuration: SavedViewConfiguration,
    current: AgendaSearch,
    catalog?: readonly number[],
  ): AgendaSearch => ({
    ...current,
    tag: appliedTagId(configuration.filters.tagIds, catalog),
  }),
} as const
