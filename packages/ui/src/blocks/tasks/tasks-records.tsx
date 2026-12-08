import {
  ListRow,
  ListRowBody,
  ListRowField,
  ListRowHeader,
  ListRowLeading,
  ListRowOpenTrigger,
  ListRowSelect,
  ListRowTitle,
  ListRowTrailing,
} from '@tc96/ui/patterns/list-view/components/list-row'
import {
  ListViewHeader,
  ListViewHeaderCell,
  ListViewHeaderSelect,
} from '@tc96/ui/patterns/list-view/components/list-view-header'
import { IconLabelProperty } from '@tc96/ui/patterns/properties/display/icon-label/icon-label-property'
import type { ReactNode } from 'react'
import { DataCollectionKanbanCard, DataCollectionListField } from '../shared/collection/data-collection-record-parts'
import {
  TasksAssigneesField,
  TasksDueField,
  type TasksFieldContext,
  TasksKindField,
  TasksPriorityField,
  TasksPriorityMark,
  TasksStatusMark,
  TasksTagsField,
} from './tasks-fields'
import type {
  TasksColumnId,
  TasksGroupBy,
  TasksLabels,
  TasksSort,
  TasksSortColumn,
  TasksSortDirection,
  TasksTask,
} from './types'

const tasksLeadingWidth = '-me-0.5 w-4'

export const tasksListToggleableColumns: readonly TasksColumnId[] = ['kind', 'priority', 'due', 'tags', 'assignees']

const tasksListFieldWidth: Partial<Record<TasksColumnId, string>> = {
  assignees: 'w-40',
  due: 'w-32',
  kind: 'w-32',
  priority: 'w-28',
  tags: 'w-24',
}

/**
 * The trailing columns a list row shows, in order: the visible list columns
 * without the one the list is grouped by.
 */
export function tasksListColumns(
  visibleColumns: ReadonlySet<TasksColumnId>,
  groupBy: TasksGroupBy | null = null,
): TasksColumnId[] {
  return tasksListToggleableColumns.filter((column) => visibleColumns.has(column) && column !== groupBy)
}

const tasksListSortColumnOf: Partial<Record<TasksColumnId, TasksSortColumn>> = {
  due: 'due',
  kind: 'kind',
  priority: 'priority',
}

const tasksListFieldOf: Partial<
  Record<TasksColumnId, (props: { context: TasksFieldContext; item: TasksTask }) => ReactNode>
> = {
  assignees: TasksAssigneesField,
  due: TasksDueField,
  kind: TasksKindField,
  priority: TasksPriorityField,
  tags: TasksTagsField,
}

/**
 * The trailing fields of a list row (Projeto, Prioridade, Vencimento, Tags and
 * Responsáveis), without the columns hidden by `visibleColumns` or the one the
 * list is grouped by. Each field takes the width of its header column.
 */
export function TasksListRowFields({
  context,
  groupBy = null,
  item,
}: Readonly<{
  /** Shared data and callbacks of the collection, read by every field. */
  context: TasksFieldContext
  /** The active grouping; the field it groups by is not repeated in the row. */
  groupBy?: TasksGroupBy | null
  /** The task the field renders. */
  item: TasksTask
}>) {
  return (
    <ListRowTrailing>
      <ListRowField always>
        {tasksListColumns(context.visibleColumns, groupBy).map((column) => {
          const Field = tasksListFieldOf[column]
          return Field ? (
            <DataCollectionListField className={tasksListFieldWidth[column]} columnId={column} key={column}>
              <Field context={context} item={item} />
            </DataCollectionListField>
          ) : null
        })}
      </ListRowField>
    </ListRowTrailing>
  )
}

export interface TasksListHeaderSelection {
  checked: boolean
  indeterminate: boolean
  onCheckedChange: (checked: boolean) => void
}

export interface TasksListHeaderProps {
  /** The trailing columns of the rows, in order; each header cell takes the width of its field. */
  columns?: readonly TasksColumnId[]
  /** Resolved texts of the block, with every key present. */
  labels: TasksLabels
  /**
   * State of the select-all checkbox; without it the checkbox does not render.
   */
  selection?: TasksListHeaderSelection
  /** Called with the column whose header the user clicked. */
  onSort?: (column: TasksSortColumn) => void
  /** The active sort. */
  sort: TasksSort
  /** The direction of the active sort. */
  sortDirection: TasksSortDirection
}

/**
 * Header row of the list layout: the select-all checkbox, when `selection` is
 * passed, and the title column, sortable when `onSort` is passed.
 */
export function TasksListHeader({
  columns = [],
  labels,
  onSort,
  selection,
  sort,
  sortDirection,
}: Readonly<TasksListHeaderProps>) {
  const sortable = (column: TasksSortColumn) => {
    const direction = sort === column ? sortDirection : null
    return {
      onSort: onSort ? () => onSort(column) : undefined,
      sortDirection: direction,
      sortLabel: onSort ? labels.sortColumn(column, direction) : undefined,
    }
  }

  return (
    <ListViewHeader data-slot="tasks-list-header">
      {selection ? (
        <ListViewHeaderSelect
          aria-label={labels.selectAll}
          checked={selection.checked}
          className={tasksLeadingWidth}
          indeterminate={selection.indeterminate}
          onCheckedChange={(checked) => selection.onCheckedChange(checked === true)}
        />
      ) : (
        <ListViewHeaderCell always className={tasksLeadingWidth} />
      )}
      <ListViewHeaderCell always className="min-w-80 flex-1" {...sortable('title')}>
        {labels.columns.title}
      </ListViewHeaderCell>
      {columns.length ? (
        <div className="flex shrink-0 gap-4">
          {columns.map((column) => {
            const sortColumn = tasksListSortColumnOf[column]
            return (
              <ListViewHeaderCell
                always
                className={tasksListFieldWidth[column]}
                key={column}
                {...(sortColumn ? sortable(sortColumn) : {})}
              >
                {labels.columns[column]}
              </ListViewHeaderCell>
            )
          })}
        </div>
      ) : null}
    </ListViewHeader>
  )
}

export const renderTasksListRow =
  (context: TasksFieldContext, groupBy: TasksGroupBy | null = null) =>
  (task: TasksTask) => {
    const { labels, onOpen, onSelectedChange, selectedIds } = context
    const selected = selectedIds.has(task.id)
    return (
      <ListRow data-slot="tasks-row" interactive={Boolean(onOpen)} selected={selected}>
        <ListRowLeading className={tasksLeadingWidth}>
          {onSelectedChange ? (
            <ListRowSelect
              aria-label={labels.selectTask(task.title)}
              checked={selected}
              className="me-0"
              onCheckedChange={(checked) => onSelectedChange(task.id, checked === true)}
            />
          ) : groupBy === 'priority' ? null : (
            <TasksPriorityMark context={context} item={task} />
          )}
        </ListRowLeading>
        <ListRowBody>
          <ListRowHeader>
            <ListRowTitle>
              <IconLabelProperty
                className="gap-2 font-medium text-foreground"
                label={
                  onOpen ? (
                    <ListRowOpenTrigger aria-label={labels.openTask(task.title)} onClick={() => onOpen(task.id)}>
                      {task.title}
                    </ListRowOpenTrigger>
                  ) : (
                    task.title
                  )
                }
                leading={groupBy === 'status' ? undefined : <TasksStatusMark context={context} item={task} />}
                variant="plain"
              />
            </ListRowTitle>
          </ListRowHeader>
        </ListRowBody>
        <TasksListRowFields context={context} groupBy={groupBy} item={task} />
      </ListRow>
    )
  }

export const renderTasksKanbanCard = (context: TasksFieldContext) => (task: TasksTask) => {
  const { labels, onAssigneesChange, onDueChange, onOpen, onPriorityChange, onTagsChange, kinds, visibleColumns } =
    context
  const kind = visibleColumns.has('kind') ? kinds.find((item) => item.id === task.kindId) : undefined
  return (
    <DataCollectionKanbanCard
      caption={kind ? [kind.label] : []}
      fields={[
        ...(visibleColumns.has('due')
          ? [
              {
                id: 'due',
                interactive: Boolean(onDueChange),
                label: labels.columns.due,
                value: <TasksDueField context={context} item={task} />,
              },
            ]
          : []),
        ...(visibleColumns.has('priority')
          ? [
              {
                id: 'priority',
                interactive: Boolean(onPriorityChange),
                label: labels.columns.priority,
                value: <TasksPriorityField context={context} item={task} />,
              },
            ]
          : []),
        ...(visibleColumns.has('assignees')
          ? [
              {
                id: 'assignees',
                interactive: Boolean(onAssigneesChange),
                label: labels.columns.assignees,
                value: <TasksAssigneesField context={context} item={task} />,
              },
            ]
          : []),
        ...(visibleColumns.has('tags')
          ? [
              {
                id: 'tags',
                interactive: Boolean(onTagsChange),
                label: labels.columns.tags,
                value: <TasksTagsField context={context} item={task} />,
              },
            ]
          : []),
      ]}
      onOpen={onOpen ? () => onOpen(task.id) : undefined}
      openLabel={labels.openTask(task.title)}
      title={task.title}
    />
  )
}
