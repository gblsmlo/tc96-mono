import { PushPinSlashIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { Card, CardDescription, CardTitle } from '@tc96/ui/card'
import { useId } from 'react'
import { DataCollectionCaption } from '../shared/collection/data-collection-record-parts'
import {
  type DocumentsFieldContext,
  DocumentsSharedMark,
  DocumentsTypeIcon,
  documentsOpens,
  documentsSizeOf,
} from './documents-fields'
import { documentsTypeOf } from './documents-options'
import { documentsOpenTrigger } from './documents-records'
import type { DocumentsRecord } from './types'

export interface DocumentsPinnedProps {
  /** Labels, callbacks and catalogs the strip renders with. */
  context: DocumentsFieldContext
  /** The pinned records, in display order. */
  records: readonly DocumentsRecord[]
}

/** Strip of the pinned records of `Documents`, shown above the collection. Renders what it gets. */
export function DocumentsPinned({ context, records }: Readonly<DocumentsPinnedProps>) {
  const headingId = useId()
  const { labels, onOpen, onPinnedChange } = context
  if (records.length === 0) return null

  return (
    <section aria-labelledby={headingId} className="grid min-w-0 gap-2" data-slot="documents-pinned">
      <h2 className="font-medium text-muted-foreground text-xs" id={headingId}>
        {labels.pinnedGroups.pinned}
      </h2>
      <ul className="flex min-w-0 gap-3 overflow-x-auto pb-1">
        {records.map((item) => {
          const size = documentsSizeOf(item)
          return (
            <Card
              className="w-64 shrink-0 flex-row items-center gap-3 p-3"
              data-slot="documents-pinned-item"
              key={item.id}
              render={<li />}
            >
              <DocumentsTypeIcon context={context} item={item} size="sm" />
              <div className="grid min-w-0 flex-1 gap-0.5">
                <CardTitle className="truncate font-medium text-sm leading-5" render={(props) => <h3 {...props} />}>
                  {onOpen && documentsOpens(item) ? (
                    <button
                      aria-label={labels.openRecord(item.name)}
                      className={documentsOpenTrigger}
                      onClick={() => onOpen(item.id)}
                      type="button"
                    >
                      {item.name}
                    </button>
                  ) : (
                    item.name
                  )}
                </CardTitle>
                <CardDescription className="flex min-w-0 items-center gap-1 text-xs tabular-nums">
                  <DocumentsSharedMark context={context} item={item} />
                  <span className="truncate">
                    <DataCollectionCaption parts={[labels.types[documentsTypeOf(item)], ...(size ? [size] : [])]} />
                  </span>
                </CardDescription>
              </div>
              {onPinnedChange ? (
                <Button
                  aria-label={labels.unpinRecord(item.name)}
                  className="relative z-10"
                  onClick={() => onPinnedChange(item.id, false)}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <PushPinSlashIcon aria-hidden="true" />
                </Button>
              ) : null}
            </Card>
          )
        })}
      </ul>
    </section>
  )
}
