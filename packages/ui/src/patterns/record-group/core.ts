import type { useRender } from '@base-ui/react/use-render'
import type { DayPickerLocale } from '@daypicker/react'
import type { ReactElement, ReactNode } from 'react'
import type {
  ViewSettingsFilter,
  ViewSettingsFilterValues,
} from '../collection-toolbar/view-settings/components/view-settings-filter-section'
import type { ViewSettingsOption } from '../collection-toolbar/view-settings/components/view-settings-submenu'
import type { RecordPropertyDisplayLabels } from '../properties/composition/record-property-value/record-property-value'
import type { PersonPropertyOption } from '../properties/display/person/person-option-content'
import type { PropertyIcon } from '../properties/shared/property-catalog'
import type { SchedulePropertyLabels } from '../properties/shared/property-labels'
import type {
  RecordGroupDefinition,
  RecordGroupFieldIdOf,
  RecordGroupIconName,
  RecordGroupValue,
} from './lib/record-group-schema'

export type RecordGroupVariant = 'card' | 'inset' | 'plain'

export type RecordGroupRowAlign = 'between' | 'start'

export type RecordGroupActionsAlign = 'between' | 'start'

export interface RecordGroupViewAll {
  /** Sets the text of the view all button. */
  label: string
  /** Called when the button is pressed. */
  onClick: () => void
}

export interface RecordGroupAddItem {
  /** Renders an icon before the label. */
  icon?: ReactNode
  /** Identifies the type in `onSelect`. */
  id: string
  /** Sets the text of the menu row. */
  label: string
}

export interface RecordGroupAddSeparator {
  /** Draws a divider between the rows before and after it. */
  type: 'separator'
}

export interface RecordGroupAdd {
  /** Disables the add button. */
  disabled?: boolean
  /** Replaces the default plus icon. */
  icon?: PropertyIcon
  /** Turns the button into a menu of types, with `{ type: 'separator' }` between groups; an empty list renders nothing. */
  items?: readonly (RecordGroupAddItem | RecordGroupAddSeparator)[]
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
  /** Sets the rows of the group, rendered inside the collapsible body. */
  children?: ReactNode
  /** Adds classes to the section. */
  className?: string
  /** When false, the group has no trigger or chevron and stays open; `open`, `defaultOpen` and `onOpenChange` are ignored. */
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
  /** Controls whether the group is open. */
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
  /** Sets the value of the row. */
  children?: ReactNode
  /** Adds classes to the row. */
  className?: string
  /** Sets the label of the row. */
  label: ReactNode
  /** Renders an icon before the label. */
  leading?: ReactNode
  /** Overrides the loading state of the group for this row. */
  loading?: boolean
}

export interface RecordGroupActionProps {
  /** Disables the button. */
  disabled?: boolean
  /** Sets the icon of the button. */
  icon: PropertyIcon
  /** Names the button. */
  label: string
  /** Called when the button is pressed. */
  onClick?: () => void
}

export interface RecordGroupDividerProps {
  /** Adds classes to the line. */
  className?: string
}

export type RecordGroupFilterOption = ViewSettingsOption

export type RecordGroupFilterField = ViewSettingsFilter

export type RecordGroupFilterValues = ViewSettingsFilterValues

export interface RecordGroupFilterProps {
  /** Sets the text of the clear filters row. */
  clearLabel?: string
  /** Sets the title of the filter section. */
  filterLabel?: string
  /** Lists the filter fields. */
  filters?: readonly RecordGroupFilterField[]
  /** Sets the selected values, by field id. */
  filterValues?: RecordGroupFilterValues
  /** Names the trigger and the popover; the trigger adds the number of selected values. */
  label: string
  /** Called with the new selected values. */
  onFilterValuesChange?: (values: RecordGroupFilterValues) => void
  /** Called with the chosen sort value. */
  onSortChange?: (value: string) => void
  /** Sets the title of the sort section. */
  sortLabel?: string
  /** Lists the sort options; without them no sort section renders. */
  sortOptions?: readonly RecordGroupFilterOption[]
  /** Sets the selected sort option. */
  sortValue?: string
}

export interface RecordGroupItemProps {
  /** Sets the trailing control, which takes at most half the row and carries its own accessible name. */
  children?: ReactNode
  /** Adds classes to the row. */
  className?: string
  /** Gives the row the hover of a link, for a title that is a link or a button. */
  interactive?: boolean
  /** Renders an icon before the title. */
  leading?: ReactNode
  /** Sets the subject of the row; it truncates first. */
  title: ReactNode
}

export interface RecordGroupLinkProps extends useRender.ComponentProps<'a'> {
  /** Renders an icon before the name. */
  leading?: ReactNode
  /** Sets plain text at the end of the row; it takes at most half the row. */
  meta?: ReactNode
}

export interface RecordStatusBadgeProps {
  /** Sets the text of the badge. */
  children: ReactNode
  /** Adds classes to the badge. */
  className?: string
  /** Sets a custom color; without it the badge is neutral. */
  color?: string
}

export interface RecordGroupSubgroupProps {
  /** Sets the content of the subgroup. */
  children?: ReactNode
  /** Adds classes to the subgroup. */
  className?: string
  /** When false, the subgroup has no trigger and stays open. */
  collapsible?: boolean
  /** Renders a count after the title. */
  count?: ReactNode
  /** Sets whether an uncontrolled subgroup starts open; it starts closed by default. */
  defaultOpen?: boolean
  /** Renders text at the end of the trigger. */
  meta?: ReactNode
  /** Called when the subgroup asks to open or close. */
  onOpenChange?: (open: boolean) => void
  /** Controls whether the subgroup is open. */
  open?: boolean
  /** Sets the title, inside an `h3` that wraps the trigger. */
  title: ReactNode
}

export type RecordGroupMetricsColumns = 1 | 2

export interface RecordGroupMetricsProps {
  /** Sets the `RecordGroupMetric` tiles. */
  children?: ReactNode
  /** Adds classes to the grid. */
  className?: string
  /** Sets the number of columns, 1 or 2. */
  columns?: RecordGroupMetricsColumns
}

export interface RecordGroupMetricProps {
  /** Adds classes to the tile. */
  className?: string
  /** Renders a decorative icon at the end of the label. */
  icon?: ReactNode
  /** Sets the label of the tile. */
  label: ReactNode
  /** Sets the gauge fill, from 0 to 1; without it no gauge renders. */
  progress?: number
  /** Renders muted text after the value, such as the goal. */
  target?: ReactNode
  /** Sets the value of the tile. */
  value: ReactNode
}

export const countActiveRecordGroupFilters = (values: RecordGroupFilterValues | undefined) =>
  Object.values(values ?? {}).reduce((count, selected) => count + selected.length, 0)

export interface RecordGroupDisplayLabels extends RecordPropertyDisplayLabels {
  schedule?: Partial<SchedulePropertyLabels>
}

export interface RecordGroupViewLabels {
  /** Names the add button, or the menu of types. */
  add: string
  /** Sets the text of the clear filters row. */
  clearFilters: string
  /** Shows while the group has nothing to list and no filter is active. */
  empty: string
  /** Names the filter trigger. */
  filter: string
  /** Sets the title of the filter section. */
  filters: string
  /** Names the actions menu of a list item, followed by the item title. */
  itemActions: string
  /** Names the status announced while `loading`. */
  loading: string
  /** Shows when the active filters leave nothing to list. */
  noMatches: string
  /** Sets the title of the sort section. */
  sort: string
  /** Sets the text of the view all button. */
  viewAll: string
}

export interface RecordGroupViewProps<S extends RecordGroupDefinition = RecordGroupDefinition> {
  /** Places the header actions at the end of the header or right after the title. */
  actionsAlign?: RecordGroupActionsAlign
  /** Adds classes to the section. */
  className?: string
  /** When false, the group has no trigger and stays open. */
  collapsible?: boolean
  /** Shows the number of entries after the title. Defaults to `true` for a `list` and `false` otherwise. */
  count?: boolean
  /** Sets whether an uncontrolled group starts open. */
  defaultOpen?: boolean
  /** Texts of the property displays of a `fields` schema, by display. */
  displayLabels?: RecordGroupDisplayLabels
  /** Renders an alert in place of the entries. */
  error?: string
  /** Selected filter values, by filter id of the schema. */
  filterValues?: RecordGroupFilterValues
  /** Adds names to the icon names the vocabulary resolves; a name without a match renders no icon. */
  icons?: Readonly<Record<RecordGroupIconName, PropertyIcon>>
  /** Overrides the default English texts; the schema's `labels` win over these defaults and lose to this prop. */
  labels?: Partial<RecordGroupViewLabels>
  /** Keeps the labels and swaps every value for a skeleton. */
  loading?: boolean
  /** DayPicker locale of the calendars of `date` and `schedule` fields, such as `ptBR` from `@daypicker/react/locale`; English by default. */
  calendarLocale?: DayPickerLocale
  /** BCP 47 locale of the dates. */
  locale?: string
  /** Called with the chosen add type id, or none without types; the add action renders only with it. */
  onAdd?: (itemId?: string) => void
  /** Called with the next filter values; the filter renders only when the schema has filters or sort options. */
  onFilterValuesChange?: (values: RecordGroupFilterValues) => void
  /** Called with the id of a list item and of the action chosen on it; without it no item action renders. */
  onItemAction?: (itemId: string, actionId: string) => void
  /** Called with the id of a list item that has no `href`; without it such an item is not a button. */
  onItemOpen?: (itemId: string) => void
  /** Called when the group asks to open or close. */
  onOpenChange?: (open: boolean) => void
  /** Called with the chosen sort value. */
  onSortChange?: (value: string) => void
  /** Called with the whole value, the changed field replaced, and its id; without it the fields are read-only. */
  onValueChange?: (next: RecordGroupValue<S>, details: { readonly id: RecordGroupFieldIdOf<S> }) => void
  /** Called by the view all button; the button renders only with it. */
  onViewAll?: () => void
  /** Controls whether the group is open. */
  open?: boolean
  /** Options that come from the server, by field id; they win over the options of the schema. */
  options?: Readonly<Partial<Record<RecordGroupFieldIdOf<S>, readonly PersonPropertyOption[]>>>
  /** Renders the element of a list item with `href`; an `a` by default. */
  renderLink?: (href: string) => ReactElement
  /** The group to render, built with `defineRecordGroup`. */
  schema: S
  /** Sets the selected sort option. */
  sortValue?: string
  /** IANA time zone of the dates; the viewer's zone by default. */
  timeZone?: string
  /** The entries: field values by id, list items, or metric values by id; missing, the group is empty. */
  value?: RecordGroupValue<S>
  /** Sets the surface of the group. */
  variant?: RecordGroupVariant
}

export {
  countRecordGroupValue,
  defineRecordGroup,
  type RecordGroupAddItemDefinition,
  type RecordGroupAddSeparatorDefinition,
  type RecordGroupAppearance,
  type RecordGroupBadgeField,
  type RecordGroupBadgeValue,
  type RecordGroupCountLabel,
  type RecordGroupDateField,
  type RecordGroupDateTimeField,
  type RecordGroupDefinition,
  type RecordGroupDisplay,
  type RecordGroupField,
  type RecordGroupFieldIdOf,
  type RecordGroupFieldKind,
  type RecordGroupFieldsDefinition,
  type RecordGroupFieldsValue,
  type RecordGroupFieldValueOf,
  type RecordGroupFilterDefinition,
  type RecordGroupIconName,
  type RecordGroupItemActionDefinition,
  type RecordGroupListDefinition,
  type RecordGroupListItem,
  type RecordGroupMetricDefinition,
  type RecordGroupMetricsDefinition,
  type RecordGroupMetricsValue,
  type RecordGroupMetricValue,
  type RecordGroupPeopleField,
  type RecordGroupPersonField,
  type RecordGroupScheduleField,
  type RecordGroupScheduleValue,
  type RecordGroupSchema,
  type RecordGroupSchemaLabels,
  type RecordGroupSchemaOption,
  type RecordGroupSelectField,
  type RecordGroupTagsField,
  type RecordGroupTextField,
  type RecordGroupTone,
  type RecordGroupValue,
} from './lib/record-group-schema'
