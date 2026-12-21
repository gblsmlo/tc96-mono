// biome-ignore-all lint/a11y/useSemanticElements: the WAI-ARIA grid pattern is used instead of table layout elements so the body can be virtualized

'use client'

import { ScrollArea, type ScrollAreaProps } from '@tc96/ui/scroll-area'
import { cn } from '@tc96/ui/lib/cn'
import type { ComponentProps, ReactNode } from 'react'

export interface DataGridFrameProps extends Omit<ScrollAreaProps, 'className' | 'viewportProps'> {
  fill: boolean
  overlay?: ReactNode
  rootProps?: ComponentProps<'div'> & Record<`data-${string}`, string | undefined>
  viewportProps?: Omit<NonNullable<ScrollAreaProps['viewportProps']>, 'className'> & { className?: string }
}

/**
 * The bordered scroll box of the grid, without its rows, so the collection's
 * loading fallback draws the same frame before the grid's code loads.
 */
export function DataGridFrame({ children, fill, overlay, rootProps, viewportProps, ...props }: DataGridFrameProps) {
  const width = fill ? 'w-full' : 'w-fit max-w-full'

  return (
    <div {...rootProps} className={cn('relative flex min-h-0 min-w-0 flex-1 flex-col', width, rootProps?.className)}>
      <ScrollArea
        {...props}
        className={cn('relative size-auto min-h-0 flex-1 rounded-md border bg-background text-sm', width)}
        viewportProps={{
          ...viewportProps,
          className: cn('grid h-full rounded-[inherit]', viewportProps?.className),
        }}
      >
        {children}
      </ScrollArea>
      {overlay}
    </div>
  )
}

export function DataGridBodyFrame({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn('relative grid', className)} role="rowgroup" />
}
