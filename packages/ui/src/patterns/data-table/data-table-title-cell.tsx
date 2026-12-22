import { cn } from '@tc96/ui/lib/cn'
import type { ComponentPropsWithoutRef, ReactElement } from 'react'

/** Props of `DataTableTitleCell`: those of a `div`. */
export type DataTableTitleCellProps = ComponentPropsWithoutRef<'div'>
/** Props of `DataTableTitle`: those of a `span`. */
export type DataTableTitleProps = ComponentPropsWithoutRef<'span'>
/** Props of `DataTableDescription`: those of a `span`. */
export type DataTableDescriptionProps = ComponentPropsWithoutRef<'span'>

/** Stacks a title and a description in a first column cell. */
export function DataTableTitleCell({ className, ...props }: DataTableTitleCellProps): ReactElement {
  return <div className={cn('grid min-w-0 gap-0.5', className)} data-slot="data-table-title-cell" {...props} />
}

/** Primary text of a title cell: medium weight, truncated. */
export function DataTableTitle({ className, ...props }: DataTableTitleProps): ReactElement {
  return (
    <span className={cn('min-w-0 truncate font-medium text-sm', className)} data-slot="data-table-title" {...props} />
  )
}

/** Secondary text of a title cell: muted, truncated. */
export function DataTableDescription({ className, ...props }: DataTableDescriptionProps): ReactElement {
  return (
    <span
      className={cn('min-w-0 truncate text-muted-foreground text-sm', className)}
      data-slot="data-table-description"
      {...props}
    />
  )
}
