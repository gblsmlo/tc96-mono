import { Button } from '@tc96/ui/button'
import type { ActionBarGroup } from '@tc96/ui/patterns/action-bar/components/action-bar'
import { StateSurface } from '@tc96/ui/patterns/surfaces/state/composition/state-surface/state-surface'
import { Skeleton } from '@tc96/ui/skeleton'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import type { DataCollectionLoadLabels, DataCollectionLoadProps } from './types'

/** Loading skeleton of a data collection, announced to assistive tech with `label`. Renders the shape of its children with no data. */
export function DataCollectionLoadSkeleton({
  children,
  className,
  label,
}: Readonly<{
  /** Content rendered inside the element. */
  children: ReactNode
  /** Extra classes merged into the root element. */
  className?: string
  /** Accessible name of the element. */
  label: string
}>) {
  return (
    <output aria-busy="true" aria-label={label} className={cn('block', className)} data-slot="data-collection-skeleton">
      {children}
    </output>
  )
}

export type DataCollectionSkeletonCell = 'avatar' | 'badge' | 'text' | 'title'

export type DataCollectionSkeletonColumns = readonly (readonly [id: string, cell: DataCollectionSkeletonCell])[]

const skeletonRows = ['a', 'b', 'c', 'd', 'e', 'f']

/** Skeleton rows of a collection table or list, shown while the data loads. Renders no data. */
export function DataCollectionRowsSkeleton({
  cells,
  grid,
  label,
}: Readonly<{
  /** Number of skeleton cells per row. */
  cells: DataCollectionSkeletonColumns
  /** Grid template of the skeleton cells. */
  grid: string
  /** Accessible name of the element. */
  label: string
}>) {
  return (
    <DataCollectionLoadSkeleton label={label}>
      <div className="grid gap-2 rounded-md border">
        <div className={cn('grid gap-4 border-b p-3', grid)}>
          {cells.map(([id]) => (
            <Skeleton className="h-3.5 w-full max-w-20" key={id} />
          ))}
        </div>
        {skeletonRows.map((row) => (
          <div className={cn('grid items-center gap-4 px-3 py-2', grid)} key={row}>
            {cells.map(([id, cell]) => (
              <DataCollectionSkeletonCellShape cell={cell} key={id} />
            ))}
          </div>
        ))}
      </div>
    </DataCollectionLoadSkeleton>
  )
}

function DataCollectionSkeletonCellShape({ cell }: Readonly<{ cell: DataCollectionSkeletonCell }>) {
  if (cell === 'title')
    return (
      <div className="grid gap-1.5">
        <Skeleton className="h-4 w-full max-w-64" />
        <Skeleton className="h-3 w-40 max-w-full" />
      </div>
    )
  if (cell === 'avatar')
    return (
      <div className="flex items-center gap-2">
        <Skeleton className="size-4 shrink-0 rounded-full" />
        <Skeleton className="h-4 w-20" />
      </div>
    )
  if (cell === 'badge') return <Skeleton className="h-6 w-24 rounded-sm" />
  return <Skeleton className="h-4 w-full max-w-24" />
}

export function dataCollectionLoadState({
  error,
  labels,
  onRetry,
  pending,
  skeleton,
}: Readonly<
  DataCollectionLoadProps & {
    labels: DataCollectionLoadLabels
    skeleton: ReactNode
  }
>): ReactNode {
  if (pending) return skeleton
  if (error)
    return (
      <StateSurface
        actions={
          onRetry ? (
            <Button onClick={onRetry} size="sm" variant="outline">
              {labels.retry}
            </Button>
          ) : undefined
        }
        description={labels.errorDescription}
        kind="error"
        title={labels.errorTitle}
      />
    )
  return null
}

/** Whether a collection is reloading: data is being read while records are already on screen. */
export const isDataCollectionReloading = (pending: boolean | undefined, recordCount: number) =>
  Boolean(pending) && recordCount > 0

/** The collection while it reloads: the records already read stay on screen, dimmed, marked busy and not clickable. A screen-reader live region next to them says `label` while it reloads. */
export function DataCollectionReloading({
  children,
  label,
  reloading,
}: Readonly<{
  /** The collection drawn with the records already read. */
  children: ReactNode
  /** Text a screen reader announces while the collection reloads; the block's loading label. */
  label: string
  /** Whether newer records are being read. */
  reloading: boolean
}>) {
  return (
    <>
      <div
        aria-busy={reloading || undefined}
        className={cn(
          'flex min-h-0 min-w-0 flex-1 flex-col transition-opacity',
          reloading && 'pointer-events-none opacity-60',
        )}
        data-slot="data-collection-reloading"
      >
        {children}
      </div>
      <output aria-live="polite" className="sr-only" data-slot="data-collection-reloading-status">
        {reloading ? label : null}
      </output>
    </>
  )
}

/** The bulk actions of a selection, every one disabled while the collection reloads. */
export const disableWhileReloading = <TData,>(
  groups: ActionBarGroup<TData>[],
  reloading: boolean,
): ActionBarGroup<TData>[] =>
  reloading
    ? groups.map((group) => ({
        ...group,
        items: group.items.map((item) => ({ ...item, disabled: true })),
      }))
    : groups
