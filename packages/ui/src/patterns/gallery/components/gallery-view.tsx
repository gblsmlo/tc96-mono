'use client'

import { Empty, EmptyDescription } from '@tc96/ui/empty'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import { skeletonKeys } from '../../collection/shared/lib/skeleton-keys'
import type { CollectionDefinition } from '../../collection/types/collection'
import { GalleryRowSkeleton, type GalleryRowSkeletonAnatomy } from './gallery-row-skeleton'
import { GalleryViewItem } from './gallery-view-item'

/** Cards per page: whole rows of three at `lg`. */
export type GalleryPageSize = 3 | 6 | 9 | 12

const pageRowsClassName = {
  3: 'grid-rows-[repeat(3,minmax(13rem,auto))] sm:grid-rows-[repeat(2,minmax(13rem,auto))] lg:grid-rows-[repeat(1,minmax(13rem,auto))]',
  6: 'grid-rows-[repeat(6,minmax(13rem,auto))] sm:grid-rows-[repeat(3,minmax(13rem,auto))] lg:grid-rows-[repeat(2,minmax(13rem,auto))]',
  9: 'grid-rows-[repeat(9,minmax(13rem,auto))] sm:grid-rows-[repeat(5,minmax(13rem,auto))] lg:grid-rows-[repeat(3,minmax(13rem,auto))]',
  12: 'grid-rows-[repeat(12,minmax(13rem,auto))] sm:grid-rows-[repeat(6,minmax(13rem,auto))] lg:grid-rows-[repeat(4,minmax(13rem,auto))]',
} as const satisfies Record<GalleryPageSize, string>

/** Props of `GalleryView`. */
export interface GalleryViewProps<TRecord> {
  /** Records to show, flat and in source order; only `getKey` and `records` are read. */
  collection: CollectionDefinition<TRecord>
  /** Content shown when the collection is empty. Defaults to `No items to show.` */
  emptyMessage?: ReactNode
  /** Renders skeleton cards instead of the records and sets `aria-busy`. Defaults to false. */
  loading?: boolean
  /** Shape of each skeleton card. */
  loadingAnatomy?: GalleryRowSkeletonAnatomy
  /** Number of skeleton cards while `loading`, when `pageSize` is not set. Defaults to 4. */
  loadingCount?: number
  /** Accessible name of each skeleton card. Defaults to `Loading item`. */
  loadingLabel?: string
  /** Size of the page the consumer passes. Reserves the height of a full page and sets the skeleton count while loading; it does not paginate. */
  pageSize?: GalleryPageSize
  /** Renders the card of one record. */
  renderRecord: (record: TRecord) => ReactNode
}

/** Responsive grid of cards (one column, two from `sm`, three from `lg`) over one collection, with loading and empty states. Never groups, sorts or paginates. */
export function GalleryView<TRecord>({
  collection,
  emptyMessage = 'No items to show.',
  loading = false,
  loadingAnatomy,
  loadingCount = 4,
  loadingLabel,
  pageSize,
  renderRecord,
}: GalleryViewProps<TRecord>) {
  return (
    <div
      aria-busy={loading ? 'true' : undefined}
      className={cn(
        'grid min-w-0 grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3',
        pageSize && (loading || collection.records.length > 0) ? pageRowsClassName[pageSize] : undefined,
      )}
      data-page-size={pageSize}
      data-slot="gallery-view"
    >
      {loading ? (
        skeletonKeys('gallery-loading', pageSize ?? loadingCount).map((skeletonKey) => (
          <GalleryRowSkeleton
            key={skeletonKey}
            {...loadingAnatomy}
            {...(loadingLabel ? { label: loadingLabel } : {})}
          />
        ))
      ) : collection.records.length ? (
        collection.records.map((record) => (
          <GalleryViewItem record={record} key={collection.getKey(record)} renderRecord={renderRecord} />
        ))
      ) : (
        <Empty className="col-span-full">
          <EmptyDescription>{emptyMessage}</EmptyDescription>
        </Empty>
      )}
    </div>
  )
}
