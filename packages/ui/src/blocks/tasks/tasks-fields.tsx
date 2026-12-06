import { ptBR } from '@daypicker/react/locale'
import { Button } from '@tc96/ui/button'
import { calendarDateFromDate, calendarDateKey } from '@tc96/ui/helpers/calendar-date'
import { dayOffsetInTimeZone, formatDate } from '@tc96/ui/helpers/date'
import { priorityAppearance, propertyIcons, statusAppearance } from '@tc96/ui/lib/vocabulary'
import { Menu, MenuPopup, MenuRadioGroup, MenuRadioItem, MenuTrigger } from '@tc96/ui/menu'
import { DateProperty } from '@tc96/ui/patterns/properties/display/date/date-property'
import { IconLabelProperty } from '@tc96/ui/patterns/properties/display/icon-label/icon-label-property'
import { PeopleProperty } from '@tc96/ui/patterns/properties/display/people/people-property'
import { SelectProperty } from '@tc96/ui/patterns/properties/display/select/select-property'
import { TagsProperty } from '@tc96/ui/patterns/properties/display/tags/tags-property'
import { PropertyMetaIcon } from '@tc96/ui/property-meta'
import { dataPriorities, dataPriorityAppearance } from '../shared/properties/data-priority'
import { DataOwner, dataSelectOptions } from '../shared/properties/data-properties'
import { tasksStatuses } from './options'
import type {
  TasksColumnId,
  TasksLabels,
  TasksOption,
  TasksPerson,
  TasksPriority,
  TasksStatus,
  TasksTag,
  TasksTask,
} from './types'

export interface TasksFieldContext {
  labels: TasksLabels
  locale: string
  now: Date
  onAssigneesChange?: (taskId: string, assigneeIds: string[]) => void
  onDueChange?: (taskId: string, dueAt: string | null) => void
  onOpen?: (taskId: string) => void
  onKindChange?: (taskId: string, kindId: string | null) => void
  onPriorityChange?: (taskId: string, priority: TasksPriority | null) => void
  onTagsChange?: (taskId: string, tagIds: string[]) => void
  onSelectedChange?: (taskId: string, selected: boolean) => void
  onStatusChange?: (taskId: string, status: TasksStatus) => void
  people: readonly TasksPerson[]
  kinds: readonly TasksOption[]
  selectedIds: ReadonlySet<string>
  tagById: ReadonlyMap<string, TasksTag>
  timeZone: string
  visibleColumns: ReadonlySet<TasksColumnId>
}

export interface TasksFieldProps {
  /** Shared data and callbacks of the collection, read by every field. */
  context: TasksFieldContext
  /** The task the field renders. */
  item: TasksTask
}

const serializeDay = (date: Date) => calendarDateKey(calendarDateFromDate(date))

const calendarDay = /^\d{4}-\d{2}-\d{2}$/

const dateDisplayOf = (value: string | null, timeZone: string) =>
  value && calendarDay.test(value) ? { timeZone: 'UTC', value: `${value}T12:00:00.000Z` } : { timeZone, value }

export const findTasksPriority = (value: string | null): TasksPriority | null =>
  dataPriorities.find((priority) => priority === value) ?? null

/** Priority of a task as an icon with its label, read-only. */
export function TasksPriorityMark({ context, item }: TasksFieldProps) {
  const { labels } = context
  return (
    <span className="flex size-4 items-center" data-slot="tasks-priority">
      <PropertyMetaIcon className="size-4" meta={priorityAppearance[item.priority ?? 'none']} />
      <span className="sr-only">{item.priority ? labels.priorities[item.priority] : labels.noPriority}</span>
    </span>
  )
}

const findTasksStatus = (value: unknown): TasksStatus | null => tasksStatuses.find((status) => status === value) ?? null

function TasksStatusIcon({ status }: Readonly<{ status: TasksStatus }>) {
  return <PropertyMetaIcon className="size-4" meta={statusAppearance[status]} />
}

/**
 * Status of a task as an icon; with `onStatusChange` the icon is a menu that
 * changes the status.
 */
export function TasksStatusMark({ context, item }: TasksFieldProps) {
  const { labels, onStatusChange } = context
  const statusLabel = labels.statuses[item.status]
  if (!onStatusChange)
    return (
      <span className="flex size-4 items-center" data-slot="tasks-status">
        <TasksStatusIcon status={item.status} />
        <span className="sr-only">{statusLabel}</span>
      </span>
    )
  return (
    <Menu>
      <MenuTrigger
        aria-label={labels.changeStatus(statusLabel)}
        className="relative z-10 -m-2 sm:-m-1.5"
        data-slot="tasks-status"
        render={<Button size="icon-sm" type="button" variant="ghost" />}
      >
        <TasksStatusIcon status={item.status} />
      </MenuTrigger>
      <MenuPopup align="start">
        <MenuRadioGroup
          aria-label={labels.status}
          onValueChange={(value) => {
            const status = findTasksStatus(value)
            if (status && status !== item.status) onStatusChange(item.id, status)
          }}
          value={item.status}
        >
          {tasksStatuses.map((status) => (
            <MenuRadioItem key={status} value={status}>
              <TasksStatusIcon status={status} />
              {labels.statuses[status]}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuPopup>
    </Menu>
  )
}

/** Read-only list of the tags of a task. */
export function TasksTags({ context, item }: TasksFieldProps) {
  const { labels, tagById } = context
  const selected = item.tagIds.flatMap((id) => {
    const tag = tagById.get(id)
    return tag ? [{ label: tag.label, value: tag.id }] : []
  })
  if (selected.length === 0) return null
  return (
    <span className="flex min-w-0 items-center" data-slot="tasks-tags">
      <TagsProperty
        ariaLabel={labels.columns.tags}
        display="count"
        options={selected}
        readOnly
        value={selected.map((option) => option.value)}
        variant="plain"
      />
    </span>
  )
}

/** Editable Tags field of a task, read-only without `onTagsChange`. */
export function TasksTagsField({ context, item }: TasksFieldProps) {
  const { labels, onTagsChange, tagById } = context
  if (!onTagsChange) return <TasksTags context={context} item={item} />
  return (
    <span className="flex min-w-0 items-center" data-slot="tasks-tags">
      <TagsProperty
        ariaLabel={labels.columns.tags}
        display="count"
        labels={labels.tagPicker}
        onValueChange={(tagIds) => onTagsChange(item.id, [...tagIds])}
        options={[...tagById.values()].map((tag) => ({
          label: tag.label,
          value: tag.id,
        }))}
        value={item.tagIds}
        variant="plain"
      />
    </span>
  )
}

/**
 * Editable Vencimento field of a task, with the overdue look and Limpar data,
 * read-only without `onDueChange`.
 */
export function TasksDueField({ context, item }: TasksFieldProps) {
  const { labels, locale, onDueChange, timeZone } = context
  return (
    <DateProperty
      ariaLabel={labels.columns.due}
      calendarLocale={ptBR}
      className={item.overdue ? 'text-warning-foreground' : undefined}
      isOverdue={Boolean(item.overdue)}
      locale={locale}
      onValueChange={onDueChange ? (dueAt) => onDueChange(item.id, dueAt) : undefined}
      readOnly={!onDueChange}
      serializeDate={serializeDay}
      {...dateDisplayOf(item.dueAt, timeZone)}
      variant="plain"
      labels={{ clear: labels.clearDate, fallback: labels.noDue }}
    />
  )
}

/** Editable Projeto field of a task, read-only without `onKindChange`. */
export function TasksKindField({ context, item }: TasksFieldProps) {
  const { kinds, labels, onKindChange } = context
  return (
    <SelectProperty
      allowEmpty={Boolean(onKindChange)}
      ariaLabel={labels.columns.kind}
      labels={{ emptyOption: labels.noKind }}
      onValueChange={
        onKindChange
          ? (kindId) => {
              if (kindId !== item.kindId) onKindChange(item.id, kindId)
            }
          : undefined
      }
      options={kinds.map((kind) => ({
        icon: propertyIcons.type,
        label: kind.label,
        tone: 'neutral',
        value: kind.id,
      }))}
      placeholder={labels.noKind}
      value={item.kindId}
      variant="plain"
    />
  )
}

/**
 * Editable Responsáveis field of a task, read-only without `onAssigneesChange`.
 */
export function TasksAssigneesField({ context, item }: TasksFieldProps) {
  const { labels, onAssigneesChange, people } = context
  return (
    <PeopleProperty
      ariaLabel={labels.columns.assignees}
      display="stack"
      labels={labels.peoplePicker}
      onValueChange={onAssigneesChange ? (assigneeIds) => onAssigneesChange(item.id, [...assigneeIds]) : undefined}
      options={people.map((person) => ({
        imageUrl: person.imageUrl,
        label: person.label,
        value: person.id,
      }))}
      placeholder={labels.unassigned}
      readOnly={!onAssigneesChange}
      value={item.assigneeIds}
      variant="plain"
    />
  )
}

export function formatTasksUpdated(value: string, now: Date, locale: string, timeZone: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return dayOffsetInTimeZone(now, date, timeZone) === 0
    ? formatDate(date, 'time', { locale, timeZone })
    : formatDate(date, 'day', { locale, timeZone })
}

/**
 * Read-only Atualização field of a task: the time when it changed today, the
 * day otherwise.
 */
export function TasksUpdatedField({ context, item }: TasksFieldProps) {
  const { locale, now, timeZone } = context
  return (
    <IconLabelProperty
      className="text-muted-foreground tabular-nums"
      label={<time dateTime={item.updatedAt}>{formatTasksUpdated(item.updatedAt, now, locale, timeZone)}</time>}
      variant="plain"
    />
  )
}

/**
 * Editable Prioridade field of a task, read-only without `onPriorityChange`.
 */
export function TasksPriorityField({ context, item }: TasksFieldProps) {
  const { labels, onPriorityChange } = context
  return (
    <SelectProperty
      allowEmpty={Boolean(onPriorityChange)}
      ariaLabel={labels.columns.priority}
      labels={{ emptyOption: labels.noPriority }}
      onValueChange={
        onPriorityChange
          ? (value) => {
              const priority = findTasksPriority(value)
              if (priority !== item.priority) onPriorityChange(item.id, priority)
            }
          : undefined
      }
      options={dataSelectOptions(dataPriorities, labels.priorities, dataPriorityAppearance)}
      placeholder={labels.noPriority}
      value={item.priority}
      variant="plain"
    />
  )
}

/**
 * Status of a task as its icon and label; the icon is a menu that changes the
 * status when `onStatusChange` is passed.
 */
export function TasksStatusField({ context, item }: TasksFieldProps) {
  return (
    <IconLabelProperty
      className="gap-2"
      label={context.labels.statuses[item.status]}
      leading={<TasksStatusMark context={context} item={item} />}
      variant="plain"
    />
  )
}

/**
 * Read-only Criada por field of a task: the avatar and the name of its creator.
 */
export function TasksCreatorField({ context, item }: TasksFieldProps) {
  const { labels, people } = context
  return (
    <DataOwner
      ariaLabel={labels.columns.creator}
      owners={people}
      placeholder={labels.noCreator}
      value={item.creatorId}
      variant="plain"
    />
  )
}
