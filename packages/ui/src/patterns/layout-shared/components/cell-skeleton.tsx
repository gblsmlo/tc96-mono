import { Skeleton } from '@tc96/ui/skeleton'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import type { CellSkeletonShape } from '../types/cell-skeleton'

/** The placeholder a table or grid cell shows while its row loads, at the height of the loaded content. */
export function CellSkeleton({ shape }: Readonly<{ shape: CellSkeletonShape }>): ReactNode {
  if (typeof shape === 'function') return shape()
  if (shape === 'none') return null
  if (shape === 'title') {
    return (
      <div className="flex h-8 min-w-4 flex-1 items-center">
        <Skeleton className="h-4 w-full" />
      </div>
    )
  }
  if (shape === 'avatar') {
    return <Skeleton className="size-6 shrink-0 rounded-full" />
  }
  if (shape === 'badge') {
    return <Skeleton className="h-6 w-20 max-w-full rounded-full" />
  }
  return (
    <div className={cn('flex min-w-4 w-full items-center', shape === 'control' ? 'h-6' : 'h-5')}>
      <Skeleton className="h-4 w-full" />
    </div>
  )
}
