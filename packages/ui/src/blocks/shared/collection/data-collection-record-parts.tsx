import {
  KanbanCard,
  KanbanCardBody,
  KanbanCardControl,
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

/** One trailing field of a `DataCollection` list row, at the width of its header column. */
export function DataCollectionListField({
  children,
  className,
  columnId,
  width,
}: Readonly<{
  /** The field to show. */
  children?: ReactNode
  /** Width class shared with the header cell of the column. */
  className?: string
  /** Id of the column the field belongs to. */
  columnId: string
  /** Width in pixels of the header cell of the column. */
  width?: number
}>) {
  return (
    <span
      className={cn('flex min-w-0 shrink-0', className)}
      data-column-id={columnId}
      style={width === undefined ? undefined : { width }}
    >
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
      {selection || icon ? (
        <ListRowLeading>
          {selection ? (
            <ListRowSelect
              aria-label={selection.label}
              checked={selection.checked}
              onCheckedChange={(checked) => selection.onCheckedChange(checked === true)}
            />
          ) : null}
          {icon}
        </ListRowLeading>
      ) : null}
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
          <ListRowDescription>
            <DataCollectionCaption parts={caption} />
          </ListRowDescription>
        ) : null}
      </ListRowBody>
      {fields || actions ? (
        <ListRowTrailing>
          {fields ? <ListRowField always>{fields}</ListRowField> : null}
          {actions ? <ListRowAction>{actions}</ListRowAction> : null}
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
  fields?: readonly DataCollectionKanbanField[]
  /** Fields already drawn as `KanbanCardField`s, such as the `fields` a collection renderer receives; placed in the body after `fields`. */
  children?: ReactNode
  /** Content rendered at the bottom. */
  footer?: ReactNode
  /** A control drawn before the title, above the open trigger. */
  leading?: ReactNode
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
  children,
  fields = [],
  footer,
  leading,
  onOpen,
  openLabel,
  title,
}: Readonly<DataCollectionKanbanCardProps>) {
  return (
    <KanbanCard interactive={Boolean(onOpen)}>
      {onOpen ? <KanbanCardOpenTrigger aria-label={openLabel} onClick={onOpen} /> : null}
      <KanbanCardHeader>
        {leading ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <KanbanCardControl>{leading}</KanbanCardControl>
            <KanbanCardTitle className="min-w-0 truncate">{title}</KanbanCardTitle>
          </span>
        ) : (
          <KanbanCardTitle className="min-w-0 truncate">{title}</KanbanCardTitle>
        )}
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
        {children}
      </KanbanCardBody>
      {footer ? <KanbanCardFooter>{footer}</KanbanCardFooter> : null}
    </KanbanCard>
  )
}
