'use client'

import type { ReactNode } from 'react'
import { CollectionPagination } from '../../collection-pagination/components/collection-pagination'
import { clampPage } from '../../layout-shared/lib/page-range'
import { useCollectionBusy } from '../store/collection-busy'
import type { CollectionDefinition, CollectionTexts, CollectionTextsOf } from '../types/definition'
import type { CollectionChangeOf } from '../types/state'

export interface CollectionFooterProps<D extends CollectionDefinition> {
  definition: D
  texts: CollectionTextsOf<D>
  page: number
  pageCount: number | undefined
  pageSize: number | undefined
  total: number | undefined
  slot: ReactNode
  onChange: (change: CollectionChangeOf<D>) => void
}

export function CollectionFooter<D extends CollectionDefinition>({
  definition,
  onChange,
  page,
  pageCount,
  pageSize,
  slot,
  texts,
  total,
}: Readonly<CollectionFooterProps<D>>): ReactNode {
  const resolved: CollectionTexts = texts
  const busy = useCollectionBusy()
  if (definition.pagination !== true || pageCount === undefined) return slot

  return (
    <>
      <CollectionPagination
        busy={busy}
        onPageChange={(next) => onChange({ page: next, type: 'page' })}
        onPageSizeChange={(size) =>
          onChange({
            pageSize: size,
            type: 'pageSize',
          } as CollectionChangeOf<D>)
        }
        page={clampPage(page, pageCount).page}
        pageCount={pageCount}
        pageSize={pageSize}
        pageSizes={definition.pageSizes}
        texts={resolved}
        total={total}
      />
      {slot}
    </>
  )
}
