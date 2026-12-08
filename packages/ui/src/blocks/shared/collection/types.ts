import type { ReactNode } from 'react'

export type DataCollectionMode = 'calendar' | 'gallery' | 'kanban' | 'list' | 'table'

export type DataCollectionToolbarMode = Exclude<DataCollectionMode, 'gallery'>

export interface DataCollectionPerson {
  id: string
  imageUrl?: string
  label: string
}

export interface DataCollectionFormatProps {
  /** BCP 47 locale used to format dates and numbers. */
  locale?: string
  /** IANA time zone dates are shown in; defaults to the viewer zone. */
  timeZone?: string
}

export interface DataCollectionLoadLabels {
  errorDescription: string
  errorTitle: string
  loading: string
  retry: string
}

export interface DataCollectionLoadProps {
  /** Shows the error state in place of the data. */
  error?: boolean
  /** Called when the user retries after an error. */
  onRetry?: () => void
  /** Data is being read. While true, a block with no records shows its skeleton and a block with records keeps them, dimmed, with the bulk actions disabled. */
  pending?: boolean
}

export interface DataCollectionToolbarLabels {
  allStatuses: string
  clearFilters: string
  create: string
  display: string
  export: string
  filterCount: (label: string, count: number) => string
  filters: string
  status: string
  title: string
  toolbar: string
}

export type DataCollectionSettingsToolbarLabels = Pick<
  DataCollectionToolbarLabels,
  'clearFilters' | 'display' | 'filterCount' | 'title' | 'toolbar'
>

export type DataCollectionModeLabels = Record<DataCollectionToolbarMode, string>

export interface DataCollectionSavedView {
  icon?: ReactNode
  id: string
  label: string
}

export interface DataCollectionSavedViewLabels {
  create: string
  delete: string
  duplicate: string
  modified: (label: string) => string
  options: (label: string) => string
  rename: string
  savedViews: string
  search: string
  searchPlaceholder: string
  update: (label: string) => string
}
