import { cn } from '@tc96/ui/lib/cn'
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react'
import {
  CollectionHeaderSelect,
  type CollectionHeaderSelectProps,
} from '../../layout-shared/components/collection-header-select'
import { CollectionSortHeader } from '../../layout-shared/components/collection-sort-header'

export type ListViewHeaderProps = ComponentPropsWithoutRef<'div'>
/** Direction of the sorted column. */
export type ListViewSortDirection = 'asc' | 'desc'

/** Props of `ListViewHeaderCell`. */
export interface ListViewHeaderCellProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Shows the cell below `lg`, like `ListRowField always`. */
  always?: boolean
  children?: ReactNode
  /** Called when the label is pressed; makes the label a button. */
  onSort?: () => void
  /** Arrow shown on the label; `null` or omitted shows none. */
  sortDirection?: ListViewSortDirection | null
  /** Accessible name of the sort button. */
  sortLabel?: string
}

/** Props of `ListViewHeaderSelect`. */
export interface ListViewHeaderSelectProps extends Omit<CollectionHeaderSelectProps, 'className' | 'children'> {
  className?: string
  /** Pixels the checkbox moves in from the start of the row; rows give their start the same padding. Overlay mode derives its own from `mediaSize`. */
  inset?: number
  /** Width in pixels of the leading media the rows hold next to their checkbox, so the first column starts where the row title does. */
  mediaSize?: number
  /** Centers the checkbox over the media instead of placing it before, as rows do when `ListRowSelect` replaces their leading media. */
  overlay?: boolean
}

/** Column header row of the list; its cells line up with the row fields. */
export function ListViewHeader({ className, ...props }: ListViewHeaderProps): ReactElement {
  return (
    <div
      className={cn(
        'flex h-[calc(--spacing(10)-1px)] min-w-0 items-center gap-3 whitespace-nowrap px-2.5 font-medium text-muted-foreground text-sm leading-none',
        className,
      )}
      data-slot="list-view-header-row"
      {...props}
    />
  )
}

/** One header cell; a sort button when `onSort` is set. */
export function ListViewHeaderCell({
  always = false,
  children,
  className,
  onSort,
  sortDirection = null,
  sortLabel,
  ...props
}: ListViewHeaderCellProps): ReactElement {
  return (
    <div
      className={cn('min-w-0 shrink-0 items-center', always ? 'flex' : 'hidden lg:flex', className)}
      data-slot="list-view-header-cell"
      data-sort={sortDirection ?? undefined}
      {...props}
    >
      {onSort ? (
        <CollectionSortHeader
          ariaLabel={sortLabel}
          direction={sortDirection ?? false}
          label={children}
          onSort={onSort}
        />
      ) : (
        <span className="truncate">{children}</span>
      )}
    </div>
  )
}

/** Selection checkbox of the header, before the first column. */
export function ListViewHeaderSelect({
  className,
  inset,
  mediaSize,
  overlay = false,
  ...props
}: ListViewHeaderSelectProps): ReactElement {
  if (overlay) {
    return (
      <div className={cn('grid shrink-0 place-items-center', className)} data-slot="list-view-header-select">
        <span className="col-start-1 row-start-1" style={{ height: mediaSize, width: mediaSize }} />
        <span className="col-start-1 row-start-1 flex">
          <CollectionHeaderSelect {...props} />
        </span>
      </div>
    )
  }

  return (
    <div
      className={cn('flex min-w-0 shrink-0 items-center gap-1', className)}
      data-slot="list-view-header-select"
      style={inset ? { marginInlineStart: inset } : undefined}
    >
      <span className="me-3 flex shrink-0 items-center">
        <CollectionHeaderSelect {...props} />
      </span>
      {mediaSize === undefined ? null : <span style={{ height: mediaSize, width: mediaSize }} />}
    </div>
  )
}

const ROW_INSET = 6
const CHECKBOX_SIZE = 16
const SELECT_GAP = 12
const MEDIA_GAP = 4
const CELL_GAP = 12

/** Distance in pixels from the start of a row to the first column of a header that has `selection`. */
export function listViewLabelStart({
  inset = 0,
  mediaSize,
  overlay = false,
}: Pick<ListViewHeaderSelectProps, 'inset' | 'mediaSize' | 'overlay'>): number {
  const select =
    overlay && mediaSize !== undefined
      ? mediaSize
      : CHECKBOX_SIZE + SELECT_GAP + (mediaSize === undefined ? 0 : MEDIA_GAP + mediaSize)
  return ROW_INSET + (overlay ? 0 : inset) + select + CELL_GAP
}

/** Distance in pixels from the start of a row to the icon column of rows that keep leading media after their checkbox; `undefined` when there is no such media. */
export function listViewIconStart({
  inset = 0,
  mediaSize,
  overlay = false,
}: Pick<ListViewHeaderSelectProps, 'inset' | 'mediaSize' | 'overlay'>): number | undefined {
  if (overlay || mediaSize === undefined) return undefined
  return ROW_INSET + inset + CHECKBOX_SIZE + SELECT_GAP + MEDIA_GAP + (mediaSize - CHECKBOX_SIZE) / 2
}

/** A header column: the cell props plus an `id` and a `label`. */
export interface ListViewColumn extends Omit<ListViewHeaderCellProps, 'children'> {
  id: string
  label: ReactNode
}

/** The header row of `ListView` built from `columns`, with the optional selection checkbox before the first one. The first column without `className` takes `min-w-80 flex-1`. */
export function ListViewColumnsHeader({
  columns,
  selection,
}: Readonly<{
  columns: readonly ListViewColumn[]
  selection?: ListViewHeaderSelectProps
}>): ReactElement {
  return (
    <ListViewHeader>
      {selection ? <ListViewHeaderSelect {...selection} /> : null}
      {columns.map(({ id, label, className, ...cell }, index) => (
        <ListViewHeaderCell className={className ?? (index === 0 ? 'min-w-80 flex-1' : undefined)} key={id} {...cell}>
          {label}
        </ListViewHeaderCell>
      ))}
    </ListViewHeader>
  )
}
