import type { ReactNode } from 'react'

export type CollectionGroupingId = string

export interface CollectionOption {
  icon?: ReactNode
  id: string
  label: string
}

export interface CollectionGroupingDimension<TRecord = unknown> {
  getGroupId: (record: TRecord) => string | null
  id: CollectionGroupingId
  label: string
  options: readonly CollectionOption[]
  setGroupId?: (record: TRecord, groupId: string | null) => TRecord
  /** Label for items whose getGroupId returns null. Defaults to a generic "unassigned". */
  unassignedLabel?: string
}

export interface CollectionRecords<TRecord = unknown> {
  getKey: (record: TRecord) => string | number
  getLabel: (record: TRecord) => string
  groupings: readonly CollectionGroupingDimension<TRecord>[]
  /** What a screen reader hears while this collection loads or reloads, such as "Carregando notas". Every layout uses it unless a block sets its own `loadingLabel`; without it the generic `viewStatusLabels.loadingRow` is used. */
  loadingLabel?: string
  records: readonly TRecord[]
}

export interface CollectionGroup<TRecord = unknown> extends CollectionOption {
  count: number
  grouping: CollectionGroupingId
  records: readonly TRecord[]
  value: string | null
}
