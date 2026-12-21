'use client'

import { ptBR } from '@daypicker/react/locale'
import { calendarDateFromDate, calendarDateKey } from '@tc96/ui/helpers/calendar-date'
import { dayOffsetInTimeZone, formatDate, resolveTimeZone } from '@tc96/ui/helpers/date'
import type { CollectionPluralText } from '@tc96/ui/patterns/collection/core'
import type { CollectionCell, CollectionCellProps } from '@tc96/ui/patterns/collection/parts'
import { DateProperty } from '@tc96/ui/patterns/properties/display/date/date-property'
import { IconLabelProperty } from '@tc96/ui/patterns/properties/display/icon-label/icon-label-property'
import { PeopleProperty } from '@tc96/ui/patterns/properties/display/people/people-property'
import { SelectProperty } from '@tc96/ui/patterns/properties/display/select/select-property'
import { TagsProperty } from '@tc96/ui/patterns/properties/display/tags/tags-property'
import { Button } from '@tc96/ui/button'
import { propertyIcons, statusAppearance, statusColor } from '@tc96/ui/lib/vocabulary'
import { dataPriorityAppearance } from '../shared/properties/data-priority'
import { dataSelectOptions } from '../shared/properties/data-properties'
import { tasksPriorities, tasksStatuses } from './options'
import type { tasksDefinition } from './tasks-definition'
import type { TasksPartsOptions } from './types'

export type TasksCellProps = CollectionCellProps<typeof tasksDefinition, TasksPartsOptions>

type TasksCell = CollectionCell<typeof tasksDefinition, TasksPartsOptions>

const serializeDay = (date: Date) => calendarDateKey(calendarDateFromDate(date))

const calendarDay = /^\d{4}-\d{2}-\d{2}$/

const dateDisplayOf = (value: string | null, timeZone: string | undefined) =>
  value && calendarDay.test(value) ? { timeZone: 'UTC', value: `${value}T12:00:00.000Z` } : { timeZone, value }

const countText = (text: CollectionPluralText, count: number) =>
  (count === 1 ? text.one : text.other).replace('{count}', String(count))

/** Renders the status of a task; choosing another reports an `edit` action for `status`. */
export const TasksStatusCell: TasksCell = ({ labels, record, report }) => (
  <SelectProperty
    ariaLabel={labels.columns.status}
    onValueChange={(value) => {
      const status = tasksStatuses.find((item) => item === value)
      if (status && status !== record.status) report({ field: 'status', id: record.id, type: 'edit', value: status })
    }}
    options={dataSelectOptions(tasksStatuses, labels.options.status, statusAppearance)}
    value={record.status}
    variant="plain"
  />
)

/** The circle before a task's title: empty until the task is done, then the Concluído icon. Pressing it reports an `edit` of `status`, `done` or back to `todo`. */
export function TasksCompleteToggle({ labels, record, report }: Pick<TasksCellProps, 'labels' | 'record' | 'report'>) {
  const done = record.status === 'done'
  const { icon: Icon } = statusAppearance[done ? 'done' : 'todo']
  return (
    <Button
      aria-label={`${labels.actions.complete}: ${record.title}`}
      aria-pressed={done}
      data-slot="tasks-complete-toggle"
      onClick={() =>
        report({
          field: 'status',
          id: record.id,
          type: 'edit',
          value: done ? 'todo' : 'done',
        })
      }
      size="icon-xs"
      variant="ghost"
    >
      <Icon aria-hidden style={{ color: statusColor(done ? 'done' : 'todo') }} weight={done ? 'fill' : 'regular'} />
    </Button>
  )
}

/** Renders the title of a task, after the complete toggle when the parts options set `completable`. */
export const TasksTitleCell: TasksCell = (props) => (
  <IconLabelProperty
    className="font-medium text-foreground"
    label={props.record.title}
    leading={props.options.completable ? <TasksCompleteToggle {...props} /> : null}
    variant="plain"
  />
)

/** Renders the tags of a task as a count; changing them reports an `edit` action for `tagIds`. */
export const TasksTagsCell: TasksCell = ({ labels, options, record, report, texts }) => (
  <span className="flex min-w-0 items-center" data-slot="tasks-tags">
    <TagsProperty
      ariaLabel={labels.columns.tags}
      display="count"
      labels={{
        ...texts.tagPicker,
        count: (count) => countText(texts.tagPicker.count, count),
      }}
      onValueChange={(tagIds) =>
        report({
          field: 'tagIds',
          id: record.id,
          type: 'edit',
          value: [...tagIds],
        })
      }
      options={options.tags.map((tag) => ({ label: tag.label, value: tag.id }))}
      value={record.tagIds}
      variant="plain"
    />
  </span>
)

/** Renders the due day of a task, with the overdue look; picking or clearing a day reports an `edit` action for `dueAt`. */
export const TasksDueCell: TasksCell = ({ labels, locale, record, report, texts, timeZone }) => (
  <DateProperty
    ariaLabel={labels.columns.due}
    calendarLocale={ptBR}
    className={record.overdue ? 'text-warning-foreground' : undefined}
    isOverdue={Boolean(record.overdue)}
    labels={{ clear: texts.clearDate, fallback: texts.noDue }}
    locale={locale}
    onValueChange={(dueAt) => report({ field: 'dueAt', id: record.id, type: 'edit', value: dueAt })}
    serializeDate={serializeDay}
    {...dateDisplayOf(record.dueAt, timeZone)}
    variant="plain"
  />
)

/** Renders the project of a task from the `kinds` catalog; choosing another reports an `edit` action for `kindId`. */
export const TasksKindCell: TasksCell = ({ catalogs, labels, record, report, texts }) => (
  <SelectProperty
    allowEmpty
    ariaLabel={labels.columns.kind}
    labels={{ emptyOption: texts.noKind }}
    onValueChange={(kindId) => {
      if (kindId !== record.kindId) report({ field: 'kindId', id: record.id, type: 'edit', value: kindId })
    }}
    options={(catalogs.kinds ?? []).map((kind) => ({
      icon: propertyIcons.type,
      label: kind.label,
      tone: 'neutral',
      value: kind.id,
    }))}
    placeholder={texts.noKind}
    value={record.kindId}
    variant="plain"
  />
)

/** Renders the assignees of a task as an avatar stack from the `people` catalog; changing them reports an `edit` action for `assigneeIds`. */
export const TasksAssigneesCell: TasksCell = ({ catalogs, labels, record, report, texts }) => (
  <PeopleProperty
    ariaLabel={labels.columns.assignees}
    display="stack"
    labels={{
      ...texts.peoplePicker,
      count: (count) => countText(texts.peoplePicker.count, count),
    }}
    onValueChange={(assigneeIds) =>
      report({
        field: 'assigneeIds',
        id: record.id,
        type: 'edit',
        value: [...assigneeIds],
      })
    }
    options={(catalogs.people ?? []).map((person) => ({
      imageUrl: person.imageUrl,
      label: person.label,
      value: person.id,
    }))}
    placeholder={texts.unassigned}
    value={record.assigneeIds}
    variant="plain"
  />
)

/** Renders the priority of a task; choosing another reports an `edit` action for `priority`, `null` for none. */
export const TasksPriorityCell: TasksCell = ({ labels, record, report }) => (
  <SelectProperty
    allowEmpty
    ariaLabel={labels.columns.priority}
    labels={{ emptyOption: labels.options.priority.none }}
    onValueChange={(value) => {
      const priority = tasksPriorities.find((item) => item === value) ?? null
      if (priority !== record.priority)
        report({
          field: 'priority',
          id: record.id,
          type: 'edit',
          value: priority,
        })
    }}
    options={dataSelectOptions(tasksPriorities, labels.options.priority, dataPriorityAppearance)}
    placeholder={labels.options.priority.none}
    value={record.priority}
    variant="plain"
  />
)

/** Renders when a task changed: the time when it changed today, the day otherwise. */
export const TasksUpdatedCell: TasksCell = ({ locale, options, record, timeZone }) => {
  const date = new Date(record.updatedAt)
  const zone = resolveTimeZone(timeZone)
  const today = options.now ? new Date(options.now) : new Date()
  const label = Number.isNaN(date.getTime())
    ? ''
    : formatDate(date, dayOffsetInTimeZone(today, date, zone) === 0 ? 'time' : 'day', { locale, timeZone: zone })
  return (
    <IconLabelProperty
      className="text-muted-foreground tabular-nums"
      label={<time dateTime={record.updatedAt}>{label}</time>}
      variant="plain"
    />
  )
}
