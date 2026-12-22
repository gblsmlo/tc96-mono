'use client'

import { Empty, EmptyDescription } from '@tc96/ui/empty'
import { viewStatusLabels } from '@tc96/ui/lib/vocabulary'
import { ScrollArea } from '@tc96/ui/scroll-area'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import { skeletonKeys } from '../../layout-shared/lib/skeleton-keys'
import type { CollectionRecords } from '../../layout-shared/types/collection-records'
import type { CollectionViewStatusProps } from '../../layout-shared/types/view-status'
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
export interface GalleryViewProps<TRecord> extends CollectionViewStatusProps<GalleryRowSkeletonAnatomy> {
  /** Records to show, flat and in source order; only `getKey` and `records` are read. */
  collection: CollectionRecords<TRecord>
  /** Size of the page the consumer passes. Reserves the height of a full page and sets the skeleton count while loading; it does not paginate. */
  pageSize?: GalleryPageSize
  /** Renders the card of one record. */
  renderRecord: (record: TRecord) => ReactNode
}

/** Responsive grid of cards (one column, two from `sm`, three from `lg`) over one collection, with loading and empty states. Never groups, sorts or paginates. */
export function GalleryView<TRecord>({
  collection,
  emptyMessage = viewStatusLabels.empty,
  loading = false,
  loadingAnatomy,
  loadingCount = 4,
  loadingLabel,
  pageSize,
  renderRecord,
}: GalleryViewProps<TRecord>) {
  return (
    <ScrollArea
      className="min-w-0 flex-1"
      data-slot="gallery-view-scroll-area"
      viewportProps={{
        className:
          'mask-b-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-y-end)))] [--fade-size:1.5rem]',
      }}
    >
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
    </ScrollArea>
  )
}
