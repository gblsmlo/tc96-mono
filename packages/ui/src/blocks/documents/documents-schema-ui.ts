import { defineViewSettings } from '@tc96/ui/patterns/view-settings/components'

export interface DocumentsViewSettingsLabels {
  allCreators: string
  allTypes: string
  clearFilters: string
  columns: Readonly<Record<'createdBy' | 'type', string>>
  defaultSort: string
  display: string
  filters: string
  group: string
  groupBy: string
  modes: Readonly<Record<'gallery' | 'list' | 'table', string>>
  noGrouping: string
  savePreference: string
  sort: string
  sortBy: string
}

/**
 * The Exibição menu of `Documents` as data. A static object cannot hold the
 * block texts the consumer overrides, so the toolbar builds this once per
 * render. The options of every item come at runtime through the menu
 * `options`, because an item shows only when its callback is set.
 */
export function createDocumentsViewSettings(labels: DocumentsViewSettingsLabels) {
  const layoutDefaults = {
    creator: null,
    groupBy: null,
    sort: null,
    type: [],
  }

  return defineViewSettings({
    defaults: {
      layouts: {
        gallery: layoutDefaults,
        list: layoutDefaults,
        table: layoutDefaults,
      },
      mode: 'table',
    },
    labels: {
      clearFilters: labels.clearFilters,
      savePreference: labels.savePreference,
      trigger: labels.display,
    },
    modes: [
      { icon: 'table', label: labels.modes.table, value: 'table' },
      { icon: 'list', label: labels.modes.list, value: 'list' },
      { icon: 'gallery', label: labels.modes.gallery, value: 'gallery' },
    ],
    sections: [
      {
        id: 'sort',
        items: [
          {
            allLabel: labels.defaultSort,
            icon: 'sort',
            id: 'sort',
            kind: 'single',
            label: labels.sortBy,
          },
        ],
        label: labels.sort,
      },
      {
        id: 'group',
        items: [
          {
            allLabel: labels.noGrouping,
            icon: 'group',
            id: 'groupBy',
            kind: 'single',
            label: labels.groupBy,
          },
        ],
        label: labels.group,
      },
      {
        id: 'filters',
        items: [
          {
            allLabel: labels.allTypes,
            countsAsFilter: true,
            icon: 'type',
            id: 'type',
            kind: 'multi',
            label: labels.columns.type,
          },
          {
            allLabel: labels.allCreators,
            countsAsFilter: true,
            icon: 'userCircle',
            id: 'creator',
            kind: 'single',
            label: labels.columns.createdBy,
          },
        ],
        label: labels.filters,
      },
    ],
    version: 1,
  })
}

/** The menu `createDocumentsViewSettings` builds. */
export type DocumentsViewSettingsSchema = ReturnType<typeof createDocumentsViewSettings>
