import type {
  RecordGroupActionsAlign,
  RecordGroupAddItem,
  RecordGroupFilterProps,
  RecordGroupVariant,
} from '@tc96/ui/patterns/record-group/core'
import type { ReactNode } from 'react'

export type RecordGroupBlockFilter = Omit<RecordGroupFilterProps, 'clearLabel' | 'filterLabel' | 'label' | 'sortLabel'>

export interface RecordGroupBlockProps {
  actionsAlign?: RecordGroupActionsAlign
  /** Types the add action offers in a menu; `onAdd` receives the chosen id. */
  addItems?: readonly RecordGroupAddItem[]
  className?: string
  /** Whether the uncontrolled group starts open. */
  defaultOpen?: boolean
  /** Error message; when set the group shows it instead of its rows. */
  error?: string
  /** The filter and sort state the consumer owns; the header filter shows only when it is passed. */
  filter?: RecordGroupBlockFilter
  /** Shows the loading state instead of the rows and the count. */
  loading?: boolean
  /** Called by the add action with the chosen item id; the add action shows only when it is passed. */
  onAdd?: (itemId?: string) => void
  onOpenChange?: (open: boolean) => void
  /** Called by the View all action; the action shows only when it is passed. */
  onViewAll?: () => void
  open?: boolean
  /** Surface of the group: plain, inset or card. */
  variant?: RecordGroupVariant
}

export interface RecordGroupBlockLabels {
  add: string
  clearFilters: string
  empty: string
  filter: string
  filters: string
  loading: string
  /** Text shown when the filters leave no rows. */
  noMatches: string
  sort: string
  title: string
  viewAll: string
}

export interface RecordGroupRowAction {
  /** Puts the action after a separator with the destructive style. */
  destructive?: boolean
  icon?: ReactNode
  /** Id reported to the consumer when the action runs. */
  id: string
  label: string
}
