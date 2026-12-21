'use client'

import type { CollectionRecordProps } from '@tc96/ui/patterns/collection/parts'
import {
  ListRow,
  ListRowBody,
  ListRowExpandToggle,
  ListRowHeader,
  ListRowLeading,
  ListRowOpenTrigger,
  ListRowSelect,
  ListRowTitle,
  ListRowTrailing,
} from '@tc96/ui/patterns/list-view/components/list-row'
import { IconLabelProperty } from '@tc96/ui/patterns/properties/display/icon-label/icon-label-property'
import { DataCollectionKanbanCard } from '../shared/collection/data-collection-record-parts'
import { type TasksCellProps, TasksCompleteToggle } from './tasks-cells'
import type { tasksDefinition } from './tasks-definition'
import type { TasksPartsOptions } from './types'

type TasksRecordProps = CollectionRecordProps<typeof tasksDefinition, TasksPartsOptions>

const openLabelOf = ({ record, texts }: TasksCellProps) => texts.openRecord.replace('{label}', record.title)

/** Renders a task as a list row: the select box, the sub-task toggle when the definition has sub-tasks, the title that opens it and the `fields` the collection draws from `layouts.list`, each editable in place. */
export function TasksListRow(props: TasksRecordProps) {
  const { fields, onSelectedChange, options, record, report, selectable, selected, texts } = props
  return (
    <ListRow data-slot="tasks-row" interactive selected={selected}>
      {onSelectedChange ? (
        <ListRowLeading>
          <ListRowSelect
            aria-label={texts.selectRecord.replace('{label}', record.title)}
            checked={selected}
            disabled={!selectable}
            onCheckedChange={(checked) => onSelectedChange(checked === true)}
          />
        </ListRowLeading>
      ) : null}
      <ListRowExpandToggle />
      <ListRowBody>
        <ListRowHeader>
          <ListRowTitle>
            <IconLabelProperty
              className="gap-2 font-medium text-foreground"
              leading={options.completable ? <TasksCompleteToggle {...props} /> : null}
              label={
                <ListRowOpenTrigger
                  aria-label={openLabelOf(props)}
                  onClick={() => report({ id: record.id, type: 'open' })}
                >
                  {record.title}
                </ListRowOpenTrigger>
              }
              variant="plain"
            />
          </ListRowTitle>
        </ListRowHeader>
      </ListRowBody>
      <ListRowTrailing>{fields}</ListRowTrailing>
    </ListRow>
  )
}

/** Renders a task as a Kanban card: the title that opens it, the project as caption, the `fields` the collection draws from `layouts.kanban`, each editable in place, and the sub-task count in the footer when the definition has sub-tasks. */
export function TasksKanbanCard(props: TasksRecordProps) {
  const { catalogs, fields, options, record, report, subRecords, visibleColumns } = props
  const kind = visibleColumns.includes('kind') ? catalogs.kinds?.find((item) => item.id === record.kindId) : undefined
  return (
    <DataCollectionKanbanCard
      caption={kind ? [kind.label] : []}
      footer={subRecords}
      leading={options.completable ? <TasksCompleteToggle {...props} /> : undefined}
      onOpen={() => report({ id: record.id, type: 'open' })}
      openLabel={openLabelOf(props)}
      title={record.title}
    >
      {fields}
    </DataCollectionKanbanCard>
  )
}
