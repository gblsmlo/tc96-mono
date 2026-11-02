import { DEFAULT_LAYOUT, type SavedViewConfiguration } from '@tc96/saved-views/contract/query'
import type { NotesSearch } from './search'

/**
 * The notes list as a saved view, and back. Notes have no filter (and no tag filter, AC-41) and one layout, and they
 * always run by last change, newest first, so a view stores that order and nothing the member can vary. Applying a view
 * opens the first page, since the page the member was on is where they are, not what the list is (AC-43).
 */
export const notesSavedView = {
  collection: 'note',
  toConfiguration: (): SavedViewConfiguration => ({
    filters: {},
    sort: { field: 'updatedAt', direction: 'desc' },
    layout: DEFAULT_LAYOUT,
  }),
  toSearch: (): NotesSearch => ({ page: 1 }),
} as const
