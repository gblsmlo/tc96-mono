import type {
  RecordGroupActionsAlign,
  RecordGroupAddItem,
  RecordGroupFilterProps,
  RecordGroupVariant,
} from '@tc96/ui/patterns/record-group/core'
import type { ReactNode } from 'react'

export type RecordGroupBlockFilter = Omit<RecordGroupFilterProps, 'clearLabel' | 'filterLabel' | 'label' | 'sortLabel'>

export interface RecordGroupBlockProps {
  /** Where the header actions sit in the header. */
  actionsAlign?: RecordGroupActionsAlign
  /** Types the add action offers in a menu; `onAdd` receives the chosen id. */
  addItems?: readonly RecordGroupAddItem[]
  /** Extra classes for the group root. */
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
  /** Called when the group opens or closes. */
  onOpenChange?: (open: boolean) => void
  /** Called by the View all action; the action shows only when it is passed. */
  onViewAll?: () => void
  /** Controlled open state of the group. */
  open?: boolean
  /** Surface of the group: plain, inset or card. */
  variant?: RecordGroupVariant
}

export interface RecordGroupBlockLabels {
  /** Label of the add action. */
  add: string
  /** Label of the clear filters item. */
  clearFilters: string
  /** Text shown when the group has no rows. */
  empty: string
  /** Label of the filter trigger. */
  filter: string
  /** Label of the filters section in the filter popover. */
  filters: string
  /** Accessible label of the loading state. */
  loading: string
  /** Text shown when the filters leave no rows. */
  noMatches: string
  /** Label of the sort submenu. */
  sort: string
  /** Title of the group. */
  title: string
  /** Label of the View all action. */
  viewAll: string
}

export interface RecordGroupRowAction {
  /** Puts the action after a separator with the destructive style. */
  destructive?: boolean
  /** Icon shown before the label. */
  icon?: ReactNode
  /** Id reported to the consumer when the action runs. */
  id: string
  /** Text of the menu item. */
  label: string
}
