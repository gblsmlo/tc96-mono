import {
  KanbanCard,
  KanbanCardBody,
  KanbanCardDescription,
  KanbanCardField,
  KanbanCardFieldLabel,
  KanbanCardFieldValue,
  KanbanCardFooter,
  KanbanCardHeader,
  KanbanCardOpenTrigger,
  KanbanCardTitle,
} from '@tc96/ui/patterns/kanban-card/components/kanban-card'
import {
  ListRow,
  ListRowAction,
  ListRowBody,
  ListRowDescription,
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
import { cn } from '@tc96/ui/lib/cn'
import { Fragment, type ReactNode } from 'react'

/** Renders the caption part of `DataCollection`. Takes prepared data through props; it never fetches or persists. */
export function DataCollectionCaption({
  parts,
}: Readonly<{
  /** The parts of the date to show. */
  parts: readonly string[]
}>) {
  return parts.map((part, index) => (
    <Fragment key={`${index}-${part}`}>
      {index > 0 ? <span aria-hidden="true"> · </span> : null}
      <span>{part}</span>
    </Fragment>
  ))
}

/** Renders the title value of a `DataCollection` record as a property display. Takes prepared values; it never fetches or edits them. */
export function DataCollectionTitleCell({
  caption,
  title,
}: Readonly<{
  /** Secondary text under the title. */
  caption?: readonly string[]
  /** Title of the element. */
  title: string
}>) {
  return (
    <span className="grid min-w-56 max-w-80 gap-0.5">
      <span className="truncate font-medium">{title}</span>
      {caption?.length ? (
        <span className="truncate text-muted-foreground tabular-nums">
          <DataCollectionCaption parts={caption} />
        </span>
      ) : null}
    </span>
  )
}

const listSelectWidth = '-me-0.5 w-4'

export interface DataCollectionListHeaderSelection {
  checked: boolean
  indeterminate: boolean
  label: string
  onCheckedChange: (checked: boolean) => void
}

export interface DataCollectionListColumn {
  /** Width class shared with the row field of the column. */
  className: string
  id: string
  label: string
}

/** Header row of the `DataCollection` list: the select-all control and the column titles. Composes the list view header parts. */
export function DataCollectionListHeader({
  actions = false,
  columns,
  icon = false,
  selection,
  title,
}: Readonly<{
  /** Reserves the width of the row actions button after the columns, so the titles stay over their fields. */
  actions?: boolean
  /** Titles of the trailing fields, in row order; each takes the width class of its field. */
  columns?: readonly DataCollectionListColumn[]
  /** The rows carry a leading icon: the title column also covers it, so the field titles stay over their fields when the list is narrower than its columns. */
  icon?: boolean
  /** Selection state of the table. */
  selection: DataCollectionListHeaderSelection
  /** Title of the element. */
  title: string
}>) {
  return (
    <ListViewHeader data-slot="data-collection-list-header">
      <ListViewHeaderSelect
        aria-label={selection.label}
        checked={selection.checked}
        className={listSelectWidth}
        indeterminate={selection.indeterminate}
        onCheckedChange={(checked) => selection.onCheckedChange(checked === true)}
      />
      <ListViewHeaderCell always className={icon ? 'min-w-86 flex-1' : 'min-w-80 flex-1'}>
        {title}
      </ListViewHeaderCell>
      {columns?.length ? (
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex shrink-0 gap-4">
            {columns.map((column) => (
              <ListViewHeaderCell always className={column.className} key={column.id}>
                {column.label}
              </ListViewHeaderCell>
            ))}
          </div>
          {actions ? <span aria-hidden="true" className="w-8 shrink-0 sm:w-7" /> : null}
        </div>
      ) : null}
    </ListViewHeader>
  )
}

/** One trailing field of a `DataCollection` list row, at the width of its header column. */
export function DataCollectionListField({
  children,
  className,
  columnId,
}: Readonly<{
  /** The field to show. */
  children?: ReactNode
  /** Width class shared with the header cell of the column. */
  className?: string
  /** Id of the column the field belongs to. */
  columnId: string
}>) {
  return (
    <span className={cn('flex min-w-0 shrink-0', className)} data-column-id={columnId}>
      {children}
    </span>
  )
}

export interface DataCollectionListRowSelection {
  checked: boolean
  label: string
  onCheckedChange: (checked: boolean) => void
}

export interface DataCollectionListRowProps {
  /** Actions rendered at the end of the row or toolbar. */
  actions?: ReactNode
  /** Secondary text under the title. */
  caption?: readonly string[]
  /** Fields shown on the row or card, in order. */
  fields?: ReactNode
  /** Icon rendered before the text. */
  icon?: ReactNode
  /** Whether the entry is marked read. */
  mark?: ReactNode
  /** Called with the record the user opens; rows and titles open only when set. */
  onOpen?: () => void
  /** The open label of the component. */
  openLabel?: string
  /** Selection state of the table. */
  selection?: DataCollectionListRowSelection
  /** Title of the element. */
  title: string
}

/** Renders the list row part of `DataCollection`. Takes prepared data through props; it never fetches or persists. */
export function DataCollectionListRow({
  actions,
  caption,
  fields,
  icon,
  mark,
  onOpen,
  openLabel,
  selection,
  title,
}: Readonly<DataCollectionListRowProps>) {
  const heading = (
    <ListRowTitle>
      {onOpen ? (
        <ListRowOpenTrigger aria-label={openLabel} onClick={onOpen}>
          {title}
        </ListRowOpenTrigger>
      ) : (
        title
      )}
    </ListRowTitle>
  )

  return (
    <ListRow interactive={Boolean(onOpen)} selected={selection?.checked}>
      {selection ? (
        <ListRowLeading className={listSelectWidth}>
          <ListRowSelect
            aria-label={selection.label}
            checked={selection.checked}
            className="me-0"
            onCheckedChange={(checked) => selection.onCheckedChange(checked === true)}
          />
        </ListRowLeading>
      ) : null}
      {icon ? <ListRowLeading className="-me-1">{icon}</ListRowLeading> : null}
      <ListRowBody>
        {mark ? (
          <ListRowHeader>
            {heading}
            <span className="flex shrink-0 items-center gap-2">{mark}</span>
          </ListRowHeader>
        ) : (
          heading
        )}
        {caption?.length ? (
          <ListRowDescription className="tabular-nums">
            <DataCollectionCaption parts={caption} />
          </ListRowDescription>
        ) : null}
      </ListRowBody>
      {fields || actions ? (
        <ListRowTrailing>
          {fields ? <ListRowField always>{fields}</ListRowField> : null}
          {actions ? <ListRowAction className="gap-1">{actions}</ListRowAction> : null}
        </ListRowTrailing>
      ) : null}
    </ListRow>
  )
}

export interface DataCollectionKanbanField {
  id: string
  interactive?: boolean
  label: string
  value: ReactNode
}

export interface DataCollectionKanbanCardProps {
  /** Secondary text under the title. */
  caption: readonly string[]
  /** Fields shown on the row or card, in order. */
  fields: readonly DataCollectionKanbanField[]
  /** Content rendered at the bottom. */
  footer?: ReactNode
  /** Called with the record the user opens; rows and titles open only when set. */
  onOpen?: () => void
  /** The open label of the component. */
  openLabel?: string
  /** Title of the element. */
  title: string
}

/** Renders the kanban card part of `DataCollection`. Takes prepared data through props; it never fetches or persists. */
export function DataCollectionKanbanCard({
  caption,
  fields,
  footer,
  onOpen,
  openLabel,
  title,
}: Readonly<DataCollectionKanbanCardProps>) {
  return (
    <KanbanCard interactive={Boolean(onOpen)}>
      {onOpen ? <KanbanCardOpenTrigger aria-label={openLabel} onClick={onOpen} /> : null}
      <KanbanCardHeader>
        <KanbanCardTitle className="min-w-0 truncate">{title}</KanbanCardTitle>
        <KanbanCardDescription className="truncate tabular-nums">
          <DataCollectionCaption parts={caption} />
        </KanbanCardDescription>
      </KanbanCardHeader>
      <KanbanCardBody>
        {fields.map((field) => (
          <KanbanCardField key={field.id}>
            <KanbanCardFieldLabel>{field.label}</KanbanCardFieldLabel>
            <KanbanCardFieldValue interactive={field.interactive}>{field.value}</KanbanCardFieldValue>
          </KanbanCardField>
        ))}
      </KanbanCardBody>
      {footer ? <KanbanCardFooter>{footer}</KanbanCardFooter> : null}
    </KanbanCard>
  )
}
