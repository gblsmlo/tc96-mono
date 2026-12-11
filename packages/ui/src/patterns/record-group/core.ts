import type { useRender } from '@base-ui/react/use-render'
import type { ReactNode } from 'react'
import type { PropertyIcon } from '../properties/shared/property-catalog'
import type {
  ViewSettingsFilter,
  ViewSettingsFilterValues,
} from '../view-settings/components/view-settings-filter-section'
import type { ViewSettingsOption } from '../view-settings/components/view-settings-submenu'

export type RecordGroupVariant = 'card' | 'inset' | 'plain'

export type RecordGroupRowAlign = 'between' | 'start'

export type RecordGroupActionsAlign = 'between' | 'start'

export interface RecordGroupViewAll {
  label: string
  onClick: () => void
}

export interface RecordGroupAddItem {
  icon?: ReactNode
  /** Identifies the type in `onSelect`. */
  id: string
  label: string
}

export interface RecordGroupAdd {
  disabled?: boolean
  /** Replaces the default plus icon. */
  icon?: PropertyIcon
  /** Turns the button into a menu of types; an empty list renders nothing. */
  items?: readonly RecordGroupAddItem[]
  /** Names the add button, or the menu with `items`. */
  label: string
  /** Called when the button is pressed, without `items`. */
  onClick?: () => void
  /** Called with the `id` of the chosen type, with `items`. */
  onSelect?: (id: string) => void
}

export interface RecordGroupProps {
  /** Renders the group's own commands in the header, outside the trigger, first of the header actions. */
  actions?: ReactNode
  /** Places `actions` at the end of the header (`"between"`) or right after the title (`"start"`). */
  actionsAlign?: RecordGroupActionsAlign
  /** Renders the add button, the last header action; with `items` it is a menu of types. */
  add?: RecordGroupAdd
  /** Places the chevron before the title (`"start"`) or right after it (`"end"`). */
  chevron?: 'start' | 'end'
  /** Sets the rows of the group, rendered inside the collapsible body. */
  children?: ReactNode
  className?: string
  /** When false, the group has no trigger or chevron and stays open; `open`, `defaultOpen`, `onOpenChange` and `chevron` are ignored. */
  collapsible?: boolean
  /** Renders a count after the title, hidden while `loading`. */
  count?: ReactNode
  /** Sets whether an uncontrolled group starts open. */
  defaultOpen?: boolean
  /** Starts the group closed and drops the vertical padding of the body; it opens when it flips to false. */
  empty?: boolean
  /** Renders muted text while `empty`, not `loading` and without `error`. */
  emptyLabel?: ReactNode
  /** Renders an alert at the top of the body; it wins over `empty`. */
  error?: ReactNode
  /** Renders the filter and sort popover in the header. */
  filter?: RecordGroupFilterProps
  /** Renders content at the end of the body; it hides with the body and while `loading`. */
  footer?: ReactNode
  /** Marks the group busy: rows show a skeleton in place of their values, labels stay, and the footer hides. */
  loading?: boolean
  /** Names the visually hidden status announced while `loading`. */
  loadingLabel?: string
  /** Called when the group asks to open or close, controlled or not. */
  onOpenChange?: (open: boolean) => void
  open?: boolean
  /** Sets the heading that names the region; without it the group has no trigger and no landmark name. */
  title?: ReactNode
  /** Sets the surface of the group: `"plain"`, `"card"` or `"inset"`. */
  variant?: RecordGroupVariant
  /** Renders the view all button, after `actions` and before the filter. */
  viewAll?: RecordGroupViewAll
}

export interface RecordGroupRowProps {
  /** Keeps the value next to a fixed-width label (`"start"`) or pushes it to the end of the row (`"between"`). */
  align?: RecordGroupRowAlign
  children?: ReactNode
  className?: string
  label: ReactNode
  leading?: ReactNode
  /** Overrides the loading state of the group for this row. */
  loading?: boolean
}

export interface RecordGroupActionProps {
  disabled?: boolean
  icon: PropertyIcon
  label: string
  onClick?: () => void
}

export interface RecordGroupDividerProps {
  className?: string
}

export type RecordGroupFilterOption = ViewSettingsOption

export type RecordGroupFilterField = ViewSettingsFilter

export type RecordGroupFilterValues = ViewSettingsFilterValues

export interface RecordGroupFilterProps {
  clearLabel?: string
  filterLabel?: string
  filters?: readonly RecordGroupFilterField[]
  /** Sets the selected values, by field id. */
  filterValues?: RecordGroupFilterValues
  /** Names the trigger and the popover; the trigger adds the number of selected values. */
  label: string
  onFilterValuesChange?: (values: RecordGroupFilterValues) => void
  onSortChange?: (value: string) => void
  sortLabel?: string
  /** Lists the sort options; without them no sort section renders. */
  sortOptions?: readonly RecordGroupFilterOption[]
  sortValue?: string
}

export interface RecordGroupItemProps {
  /** Sets the trailing control, which takes at most half the row and carries its own accessible name. */
  children?: ReactNode
  className?: string
  /** Gives the row the hover of a link, for a title that is a link or a button. */
  interactive?: boolean
  leading?: ReactNode
  /** Sets the subject of the row; it truncates first. */
  title: ReactNode
}

export interface RecordGroupLinkProps extends useRender.ComponentProps<'a'> {
  leading?: ReactNode
  /** Sets plain text at the end of the row; it takes at most half the row. */
  meta?: ReactNode
}

export interface RecordStatusBadgeProps {
  children: ReactNode
  className?: string
  /** Sets a custom color; without it the badge is neutral. */
  color?: string
}

export interface RecordGroupSubgroupProps {
  /** Places the chevron before the title (`"start"`) or at the end of the trigger (`"end"`). */
  chevron?: 'start' | 'end'
  children?: ReactNode
  className?: string
  /** When false, the subgroup has no trigger and stays open. */
  collapsible?: boolean
  count?: ReactNode
  /** Sets whether an uncontrolled subgroup starts open; it starts closed by default. */
  defaultOpen?: boolean
  meta?: ReactNode
  onOpenChange?: (open: boolean) => void
  open?: boolean
  /** Sets the title, inside an `h3` that wraps the trigger. */
  title: ReactNode
}

export type RecordGroupMetricsColumns = 1 | 2

export interface RecordGroupMetricsProps {
  children?: ReactNode
  className?: string
  /** Sets the number of columns, 1 or 2. */
  columns?: RecordGroupMetricsColumns
}

export interface RecordGroupMetricProps {
  className?: string
  /** Renders a decorative icon at the end of the label. */
  icon?: ReactNode
  label: ReactNode
  /** Sets the gauge fill, from 0 to 1; without it no gauge renders. */
  progress?: number
  /** Renders muted text after the value, such as the goal. */
  target?: ReactNode
  value: ReactNode
}

export const countActiveRecordGroupFilters = (values: RecordGroupFilterValues | undefined) =>
  Object.values(values ?? {}).reduce((count, selected) => count + selected.length, 0)
