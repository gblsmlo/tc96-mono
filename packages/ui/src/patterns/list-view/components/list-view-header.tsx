import { ArrowDownIcon, ArrowUpIcon } from '@phosphor-icons/react'
import { Checkbox } from '@tc96/ui/checkbox'
import { cn } from '@tc96/ui/lib/cn'
import type { ComponentProps, ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react'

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
export interface ListViewHeaderSelectProps extends Omit<ComponentProps<typeof Checkbox>, 'className'> {
  className?: string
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
  const SortIcon = sortDirection === 'asc' ? ArrowUpIcon : ArrowDownIcon

  return (
    <div
      className={cn('min-w-0 shrink-0 items-center', always ? 'flex' : 'hidden lg:flex', className)}
      data-slot="list-view-header-cell"
      data-sort={sortDirection ?? undefined}
      {...props}
    >
      {onSort ? (
        <button
          aria-label={sortLabel}
          className={cn(
            'flex min-w-0 items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
            sortDirection && 'text-foreground',
          )}
          data-slot="list-view-header-sort"
          onClick={onSort}
          type="button"
        >
          <span className="truncate">{children}</span>
          {sortDirection ? <SortIcon aria-hidden="true" className="size-3.5 shrink-0" /> : null}
        </button>
      ) : (
        <span className="truncate">{children}</span>
      )}
    </div>
  )
}

/** Selection checkbox of the header, before the first column. */
export function ListViewHeaderSelect({ className, ...props }: ListViewHeaderSelectProps): ReactElement {
  return (
    <ListViewHeaderCell always className={className} data-slot="list-view-header-select">
      <Checkbox {...props} />
    </ListViewHeaderCell>
  )
}
