import { defineViewSwitcher } from '@tc96/ui/patterns/view-switcher/components'
import type { DataCollectionSavedViewLabels } from './types'

export const dataCollectionSavedViewPrefix = 'saved:'

export const dataCollectionViewIconName = (view: string) => `view:${view}`

export const dataCollectionSavedViewIconName = (savedViewId: string) => `saved:${savedViewId}`

/**
 * The view switcher of a data collection as data: the fixed views, outside
 * the search, then the saved views, searched from six. It depends only on
 * the block texts; the views, the handlers and the modified state reach the
 * switcher through its props. Saved view ids carry
 * `dataCollectionSavedViewPrefix`, so they never clash with a fixed view id.
 */
export function createDataCollectionViewSwitcher(label: string, labels: Readonly<DataCollectionSavedViewLabels>) {
  return defineViewSwitcher({
    groups: [
      { actions: ['duplicate'], id: 'views', label, searchable: false },
      {
        actions: ['rename', 'duplicate', 'delete', 'update'],
        id: 'saved',
        label: labels.savedViews,
      },
    ],
    labels: {
      create: labels.create,
      delete: labels.delete,
      duplicate: labels.duplicate,
      rename: labels.rename,
    },
    search: {
      label: labels.search,
      minViews: 6,
      placeholder: labels.searchPlaceholder,
    },
  })
}
