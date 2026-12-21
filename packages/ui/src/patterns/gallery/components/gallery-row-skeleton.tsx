import { Card, CardFooter, CardHeader } from '@tc96/ui/card'
import { viewStatusLabels } from '@tc96/ui/lib/vocabulary'
import { Separator } from '@tc96/ui/separator'
import { Skeleton } from '@tc96/ui/skeleton'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactElement } from 'react'
import { skeletonKeys } from '../../layout-shared/lib/skeleton-keys'
import type { CollectionDensity } from '../../layout-shared/types/density'

export type { CollectionDensity }

/** Shape of a skeleton card, so it keeps the height of a loaded card. */
export interface GalleryRowSkeletonAnatomy {
  /** Shows an action button placeholder in the header. Defaults to false. */
  action?: boolean
  /** Card padding step; `compact` uses tighter padding. Defaults to `medium`. */
  density?: CollectionDensity
  /** Placeholder lines of the description; 0 omits it. Defaults to 1. */
  descriptionLines?: number
  /** Shows the eyebrow placeholder above the title. Defaults to true. */
  eyebrow?: boolean
  /** Shows the footer placeholder. Defaults to true. */
  footer?: boolean
  /** Placeholder lines of the title. Defaults to 1. */
  titleLines?: 1 | 2
}

/** Props of `GalleryRowSkeleton`: the anatomy plus its accessible name. */
export interface GalleryRowSkeletonProps extends GalleryRowSkeletonAnatomy {
  /** Accessible name of the skeleton. Defaults to `viewStatusLabels.loadingItem`. */
  label?: string
}

const titleWidths = ['w-1/2', 'w-1/3'] as const
const descriptionWidths = ['w-full', 'w-11/12', 'w-4/5', 'w-2/3'] as const

/** Card-shaped placeholder for a gallery item while data loads, announced as busy. */
export function GalleryRowSkeleton({
  action = false,
  density = 'medium',
  descriptionLines = 1,
  eyebrow = true,
  footer = true,
  label = viewStatusLabels.loadingItem,
  titleLines = 1,
}: GalleryRowSkeletonProps): ReactElement {
  return (
    <output
      aria-busy="true"
      aria-label={label}
      className="contents"
      data-density={density}
      data-description-lines={descriptionLines}
    >
      <Card aria-hidden="true" className="min-h-52 pointer-events-none select-none" render={<article />}>
        <CardHeader className={density === 'compact' ? 'p-4' : undefined}>
          {eyebrow || action ? (
            <div className="flex items-center justify-between gap-2">
              <Skeleton className={cn('my-0.5 h-3 w-1/3', !eyebrow && 'invisible')} />
              {action ? <Skeleton className="size-7 rounded-md sm:size-6" /> : null}
            </div>
          ) : null}
          <div className="flex flex-col">
            {skeletonKeys('title', titleLines).map((key, position) => (
              <Skeleton className={cn('my-px h-4', titleWidths[position % titleWidths.length])} key={key} />
            ))}
          </div>
          {descriptionLines > 0 ? (
            <div className="flex flex-col">
              {skeletonKeys('description', descriptionLines).map((key, position) => (
                <Skeleton
                  className={cn('my-0.75 h-3.5', descriptionWidths[position % descriptionWidths.length])}
                  key={key}
                />
              ))}
            </div>
          ) : null}
        </CardHeader>
        {footer ? (
          <>
            <Separator className="mt-auto" />
            <CardFooter className={cn('justify-between gap-3', density === 'compact' && 'px-4 py-3')}>
              <Skeleton className="my-1 h-3 w-28" />
              <Skeleton className="size-6 rounded-full" />
            </CardFooter>
          </>
        ) : null}
      </Card>
    </output>
  )
}
